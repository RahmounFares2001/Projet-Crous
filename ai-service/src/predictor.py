"""LightGBM training and multi-day CROUS 1-euro meal prediction pipeline."""

import os
from datetime import timedelta

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

from .calendar_features import CALENDAR_COLUMNS, add_calendar_features
from .cleaner import load_table
from .config import DEFAULT_CLEAN_PATH, DEFAULT_MODEL_PATH, DEFAULT_SALES_PATH, PREDS_DIR

FRENCH_DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
TRAIN_CALENDAR_COLUMNS = [c for c in CALENDAR_COLUMNS if c not in {"is_weekend", "is_holiday"}]
BASE_FEATURES = ["effectif_etudiants", "day_of_week"] + TRAIN_CALENDAR_COLUMNS
SEASONAL_FEATURES = ["month", "week_of_year"]
PREDICTION_COLUMNS = [
    "Date",
    "Jour",
    "Nb_Cours",
    "Effectif_PRONOTE",
    "Effectif_Estime",
    "Repas_Predits",
    *CALENDAR_COLUMNS,
]


def _parse_mixed_dates(series: pd.Series) -> pd.Series:
    """Parse both DD/MM/YYYY and YYYY-MM-DD date strings reliably into YYYY-MM-DD."""
    text = series.astype(str).str.strip()
    slash_mask = text.str.contains("/", regex=False)
    parsed = pd.Series(pd.NaT, index=series.index, dtype="datetime64[ns]")
    if slash_mask.any():
        parsed.loc[slash_mask] = pd.to_datetime(text.loc[slash_mask], dayfirst=True, errors="coerce")
    if (~slash_mask).any():
        parsed.loc[~slash_mask] = pd.to_datetime(text.loc[~slash_mask], format="ISO8601", errors="coerce")
    return parsed.dt.strftime("%Y-%m-%d")


def _add_time_features(df: pd.DataFrame, include_seasonality: bool = False) -> pd.DataFrame:
    """Append numeric calendar features derived from ISO `Date` without leakage."""
    out = df.copy()
    dt = pd.to_datetime(out["Date"], format="%Y-%m-%d")
    out["day_of_week"] = dt.dt.day_of_week.astype("int64")
    out["Jour"] = out["day_of_week"].map(lambda idx: FRENCH_DAYS[idx])
    if include_seasonality:
        out["month"] = dt.dt.month.astype("int64")
        out["week_of_year"] = dt.dt.isocalendar().week.astype("int64")
    return out


def load_sales_history(sales_path: str = DEFAULT_SALES_PATH) -> pd.DataFrame:
    """Load daily meal sales history, drop leakage columns (`ecart`), and enrich calendar flags."""
    raw = load_table(sales_path).copy()
    date_col = next((c for c in raw.columns if c.lower() == "date"), None)
    if not date_col:
        raise ValueError("Le fichier d'historique doit contenir une colonne 'date' ou 'Date'.")

    raw["Date"] = _parse_mixed_dates(raw[date_col])
    if "ecart" in raw.columns:
        raw = raw.drop(columns=["ecart"])

    for col in ("effectif_etudiants", "ventes_repas_1euro"):
        if col not in raw.columns:
            raise ValueError(f"Colonne requise manquante dans l'historique : {col}")
        raw[col] = pd.to_numeric(raw[col], errors="coerce")

    raw = raw.dropna(subset=["Date", "effectif_etudiants", "ventes_repas_1euro"]).copy()
    raw = raw.sort_values("Date").drop_duplicates(subset=["Date"], keep="last").reset_index(drop=True)

    missing_cal = [c for c in CALENDAR_COLUMNS if c not in raw.columns]
    if missing_cal:
        raw = add_calendar_features(raw)

    return raw


def aggregate_clean_daily(clean_path: str = DEFAULT_CLEAN_PATH) -> pd.DataFrame:
    """Aggregate cleaned PRONOTE rows (`Date`, `Effectif`, calendar flags) into 1 row per course date."""
    clean_df = load_table(clean_path).copy()
    if clean_df.empty:
        raise ValueError(f"Le fichier nettoyé est vide : {clean_path}")

    clean_df["Date"] = _parse_mixed_dates(clean_df["Date"])
    clean_df["Effectif"] = pd.to_numeric(clean_df["Effectif"], errors="coerce")
    clean_df = clean_df.dropna(subset=["Date", "Effectif"]).copy()

    missing_cal = [c for c in CALENDAR_COLUMNS if c not in clean_df.columns]
    if missing_cal:
        clean_df = add_calendar_features(clean_df)

    agg_spec: dict[str, tuple[str, str]] = {
        "Effectif_PRONOTE": ("Effectif", "sum"),
        "Nb_Cours": ("Effectif", "size"),
    }
    for col in CALENDAR_COLUMNS:
        agg_spec[col] = (col, "max")

    daily = clean_df.groupby("Date", as_index=False).agg(**agg_spec)
    daily["Effectif_PRONOTE"] = daily["Effectif_PRONOTE"].astype("int64")
    daily["Nb_Cours"] = daily["Nb_Cours"].astype("int64")
    return daily.sort_values("Date").reset_index(drop=True)


def _build_lgbm_regressor(n_rows: int) -> lgb.LGBMRegressor:
    """Configure LightGBM linear trees cleanly for small mock histories or multi-year datasets."""
    if n_rows < 180:
        return lgb.LGBMRegressor(
            linear_tree=True,
            n_estimators=100,
            learning_rate=0.05,
            max_depth=2,
            num_leaves=4,
            min_child_samples=5,
            reg_lambda=1.0,
            random_state=42,
            verbose=-1,
        )
    return lgb.LGBMRegressor(
        linear_tree=True,
        n_estimators=250,
        learning_rate=0.04,
        max_depth=4,
        num_leaves=15,
        min_child_samples=15,
        subsample=0.9,
        colsample_bytree=0.9,
        reg_lambda=1.0,
        random_state=42,
        verbose=-1,
    )


def _fit_pronote_calibrator(sales_df: pd.DataFrame, daily_clean: pd.DataFrame) -> dict:
    """Fit non-negative zero-intercept mapping from PRONOTE daily aggregates to campus headcount."""
    overlap = sales_df[["Date", "effectif_etudiants"]].merge(
        daily_clean[["Date", "Effectif_PRONOTE", "Nb_Cours"]],
        on="Date",
        how="inner",
    )
    if len(overlap) < 5:
        return {"model": None, "ratio": 1.0, "overlap_days": len(overlap), "cal_mae": None}

    cal = Ridge(alpha=10.0, fit_intercept=False, positive=True)
    X_ov = overlap[["Effectif_PRONOTE", "Nb_Cours"]]
    cal.fit(X_ov, overlap["effectif_etudiants"])
    cal_pred = np.clip(cal.predict(X_ov), 0, overlap["Effectif_PRONOTE"])
    return {
        "model": cal,
        "ratio": float(overlap["effectif_etudiants"].sum() / max(overlap["Effectif_PRONOTE"].sum(), 1)),
        "overlap_days": len(overlap),
        "cal_mae": float(mean_absolute_error(overlap["effectif_etudiants"], cal_pred)),
    }


def _evaluate_chronological(sales_df: pd.DataFrame, feature_cols: list[str]) -> dict | None:
    """Hold out the most recent full month (or final 25% of rows) to measure out-of-sample error."""
    if len(sales_df) < 20:
        return None

    last_month_prefix = sales_df["Date"].iloc[-1][:7]
    train_mask = ~sales_df["Date"].str.startswith(last_month_prefix)
    if train_mask.sum() < 15 or (~train_mask).sum() < 5:
        split_idx = int(len(sales_df) * 0.75)
        train_df = sales_df.iloc[:split_idx]
        val_df = sales_df.iloc[split_idx:]
    else:
        train_df = sales_df.loc[train_mask]
        val_df = sales_df.loc[~train_mask]

    val_model = _build_lgbm_regressor(len(train_df))
    val_model.fit(train_df[feature_cols], train_df["ventes_repas_1euro"])
    preds = np.clip(val_model.predict(val_df[feature_cols]), 0, None)

    return {
        "val_start": str(val_df["Date"].iloc[0]),
        "val_end": str(val_df["Date"].iloc[-1]),
        "val_days": int(len(val_df)),
        "train_days": int(len(train_df)),
        "mae": float(mean_absolute_error(val_df["ventes_repas_1euro"], preds)),
        "rmse": float(root_mean_squared_error(val_df["ventes_repas_1euro"], preds)),
        "actual_sum": int(round(val_df["ventes_repas_1euro"].sum())),
        "pred_sum": int(round(preds.sum())),
    }


def train_model(
    sales_path: str = DEFAULT_SALES_PATH,
    clean_path: str = DEFAULT_CLEAN_PATH,
    model_path: str = DEFAULT_MODEL_PATH,
) -> dict:
    """Train LightGBM on sales history (excluding weekends & public holidays), calibrate PRONOTE scaling, and save."""
    sales_df = load_sales_history(sales_path)
    total_raw_rows = len(sales_df)
    sales_df = sales_df[(sales_df["is_weekend"] == 0) & (sales_df["is_holiday"] == 0)].reset_index(drop=True)
    excluded_rows = total_raw_rows - len(sales_df)
    if sales_df.empty:
        raise ValueError("Aucune donnée d'entraînement valide après exclusion des week-ends et jours fériés.")

    daily_clean = aggregate_clean_daily(clean_path)

    distinct_months = pd.to_datetime(sales_df["Date"]).dt.to_period("M").nunique()
    include_seasonality = len(sales_df) >= 180 and distinct_months >= 6
    sales_feat = _add_time_features(sales_df, include_seasonality=include_seasonality)
    feature_cols = BASE_FEATURES + (SEASONAL_FEATURES if include_seasonality else [])

    val_metrics = _evaluate_chronological(sales_feat, feature_cols)
    model = _build_lgbm_regressor(len(sales_feat))
    model.fit(sales_feat[feature_cols], sales_feat["ventes_repas_1euro"])

    calibrator_info = _fit_pronote_calibrator(sales_feat, daily_clean)

    bundle = {
        "model": model,
        "calibrator": calibrator_info["model"],
        "fallback_ratio": calibrator_info["ratio"],
        "overlap_days": calibrator_info["overlap_days"],
        "cal_mae": calibrator_info["cal_mae"],
        "feature_cols": feature_cols,
        "include_seasonality": include_seasonality,
        "train_rows": int(len(sales_feat)),
        "excluded_weekend_holiday_rows": int(excluded_rows),
        "train_min_date": str(sales_feat["Date"].min()),
        "train_max_date": str(sales_feat["Date"].max()),
        "val_metrics": val_metrics,
    }

    os.makedirs(os.path.dirname(os.path.abspath(model_path)), exist_ok=True)
    joblib.dump(bundle, model_path)
    return bundle


def _estimate_campus_effectif(df: pd.DataFrame, bundle: dict) -> np.ndarray:
    """Map PRONOTE daily aggregates onto campus headcount scale; keep 0 when no courses exist."""
    if "effectif_etudiants" in df.columns:
        return pd.to_numeric(df["effectif_etudiants"], errors="coerce").fillna(0).to_numpy()

    cal = bundle.get("calibrator")
    if cal is not None:
        raw_est = cal.predict(df[["Effectif_PRONOTE", "Nb_Cours"]])
    else:
        raw_est = df["Effectif_PRONOTE"].to_numpy() * bundle.get("fallback_ratio", 1.0)

    est = np.clip(raw_est, 0, df["Effectif_PRONOTE"].to_numpy())
    est = np.where(df["Nb_Cours"].to_numpy() <= 0, 0, est)
    return np.round(est).astype("int64")


def _export_predictions_pdf(pred_df: pd.DataFrame, pdf_path: str, summary_info: dict) -> None:
    """Export daily LightGBM meal predictions to an A4 PDF table."""
    os.makedirs(os.path.dirname(os.path.abspath(pdf_path)), exist_ok=True)
    doc = SimpleDocTemplate(
        pdf_path,
        pagesize=A4,
        leftMargin=24,
        rightMargin=24,
        topMargin=28,
        bottomMargin=28,
    )
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("Prévisions LightGBM — Ventes de repas 1 € (CROUS)", styles["Title"]),
        Spacer(1, 8),
    ]

    if pred_df.empty:
        elements.append(Paragraph("Aucune date future disponible dans les données PRONOTE.", styles["Normal"]))
    else:
        total_repas = int(pred_df["Repas_Predits"].sum())
        open_days = int((pred_df["Nb_Cours"] > 0).sum())
        summary = (
            f"Période prédite : {pred_df['Date'].min()} au {pred_df['Date'].max()} "
            f"({len(pred_df)} jours affichés, {open_days} avec cours) | "
            f"Total prévu : {total_repas} repas<br/>"
            f"Historique entraînement : {summary_info['train_min_date']} au {summary_info['train_max_date']} "
            f"({summary_info['train_rows']} jours) | "
            f"Horizon max PRONOTE : {summary_info['total_future_course_days']} jours de cours "
            f"sur {summary_info['total_future_calendar_days']} jours calendaires "
            f"(jusqu'au {summary_info['max_pronote_date']})"
        )
        elements.append(Paragraph(summary, styles["Normal"]))
        elements.append(Spacer(1, 10))

        header = ["Date", "Jour", "Cours", "Eff.Est", "RepasPred", "Hol", "Vac", "Wknd", "Ram", "StM2", "StM1", "StL2"]
        rows = [header] + [
            [
                str(r.Date),
                str(r.Jour)[:8],
                str(r.Nb_Cours),
                str(r.Effectif_Estime),
                str(r.Repas_Predits),
                str(r.is_holiday),
                str(r.is_university_vacation),
                str(r.is_weekend),
                str(r.is_ramadan),
                str(r.is_m2_internship),
                str(r.is_m1_internship),
                str(r.is_l2_internship),
            ]
            for r in pred_df.itertuples(index=False)
        ]
        table = Table(rows, colWidths=[60, 46, 36, 44, 52, 28, 28, 34, 30, 32, 32, 32], repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 8),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                    ("FONTSIZE", (0, 1), (-1, -1), 7.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                ]
            )
        )
        elements.append(table)

    doc.build(elements)


def predict_future(
    clean_path: str = DEFAULT_CLEAN_PATH,
    model_path: str = DEFAULT_MODEL_PATH,
    start_date: str | None = None,
    days: int | None = None,
    include_closed: bool = False,
    output_csv: str | None = None,
    output_xlsx: str | None = None,
    output_pdf: str | None = None,
) -> tuple[pd.DataFrame, dict]:
    """Predict future daily 1-euro meal sales from cleaned PRONOTE timetables and save outputs."""
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Modèle introuvable : {model_path}")

    bundle = joblib.load(model_path)
    daily = aggregate_clean_daily(clean_path)
    max_pronote_date = str(daily["Date"].max())

    train_max_dt = pd.to_datetime(bundle["train_max_date"]).date()
    default_start_dt = train_max_dt + timedelta(days=1)
    start_dt = pd.to_datetime(start_date).date() if start_date else default_start_dt
    max_dt = pd.to_datetime(max_pronote_date).date()

    all_future_course_days = int((pd.to_datetime(daily["Date"]).dt.date >= start_dt).sum())
    all_future_cal_days = max(0, (max_dt - start_dt).days + 1)

    end_dt = min(max_dt, start_dt + timedelta(days=days - 1)) if days is not None else max_dt

    if include_closed:
        full_dates = pd.DataFrame(
            {"Date": pd.date_range(start_dt, end_dt, freq="D").strftime("%Y-%m-%d")}
        )
        fut = full_dates.merge(
            daily[["Date", "Effectif_PRONOTE", "Nb_Cours"]],
            on="Date",
            how="left",
        )
        fut["Effectif_PRONOTE"] = fut["Effectif_PRONOTE"].fillna(0).astype("int64")
        fut["Nb_Cours"] = fut["Nb_Cours"].fillna(0).astype("int64")
        fut = add_calendar_features(fut)
    else:
        mask = (pd.to_datetime(daily["Date"]).dt.date >= start_dt) & (
            pd.to_datetime(daily["Date"]).dt.date <= end_dt
        )
        fut = daily.loc[mask].copy().reset_index(drop=True)

    if fut.empty:
        out_df = pd.DataFrame(columns=PREDICTION_COLUMNS)
    else:
        fut = _add_time_features(fut, include_seasonality=bundle["include_seasonality"])
        fut["effectif_etudiants"] = _estimate_campus_effectif(fut, bundle)

        raw_preds = bundle["model"].predict(fut[bundle["feature_cols"]])
        preds = np.clip(np.round(raw_preds), 0, None).astype("int64")
        closed_mask = (
            (fut["Nb_Cours"].to_numpy() <= 0)
            | (fut["is_weekend"].to_numpy() == 1)
            | (fut["is_holiday"].to_numpy() == 1)
        )
        preds = np.where(closed_mask, 0, preds)

        fut["Effectif_Estime"] = fut["effectif_etudiants"].astype("int64")
        fut["Repas_Predits"] = preds
        out_df = fut[PREDICTION_COLUMNS].copy()

    suffix = f"_{days}j" if days is not None else "_tous_jours"
    os.makedirs(PREDS_DIR, exist_ok=True)
    csv_out = output_csv or os.path.join(PREDS_DIR, f"predictions_repas_1euro{suffix}.csv")
    xlsx_out = output_xlsx or os.path.join(PREDS_DIR, f"predictions_repas_1euro{suffix}.xlsx")
    pdf_out = output_pdf or os.path.join(PREDS_DIR, f"predictions_repas_1euro{suffix}.pdf")

    meta = {
        "train_min_date": bundle["train_min_date"],
        "train_max_date": bundle["train_max_date"],
        "train_rows": bundle["train_rows"],
        "val_metrics": bundle["val_metrics"],
        "overlap_days": bundle["overlap_days"],
        "cal_mae": bundle["cal_mae"],
        "start_date": start_dt.isoformat(),
        "end_date": end_dt.isoformat(),
        "max_pronote_date": max_pronote_date,
        "total_future_course_days": all_future_course_days,
        "total_future_calendar_days": all_future_cal_days,
        "predicted_days": int(len(out_df)),
        "predicted_course_days": int((out_df["Nb_Cours"] > 0).sum()) if not out_df.empty else 0,
        "csv_path": csv_out,
        "xlsx_path": xlsx_out,
        "pdf_path": pdf_out,
    }

    out_df.to_csv(csv_out, index=False, encoding="utf-8-sig")
    out_df.to_excel(xlsx_out, index=False)
    _export_predictions_pdf(out_df, pdf_out, meta)
    return out_df, meta
