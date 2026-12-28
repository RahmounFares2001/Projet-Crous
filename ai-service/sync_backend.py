"""Sync PRONOTE timetable summaries, LightGBM training, and predictions to the NestJS backend."""

import argparse
import os
import sys

import pandas as pd
import requests

from src.config import DATA_DIR, DEFAULT_CLEAN_PATH, DEFAULT_MODEL_PATH, DEFAULT_SALES_PATH
from src.predictor import aggregate_clean_daily, predict_future, train_model


def _headers(api_key: str | None) -> dict[str, str]:
    hdrs = {"Content-Type": "application/json"}
    if api_key:
        hdrs["x-api-key"] = api_key
    return hdrs


def build_timetable_payload(clean_path: str) -> dict:
    """Convert aggregated cleaned PRONOTE data into POST /api/timetables/import payload."""
    daily = aggregate_clean_daily(clean_path)
    days = [
        {
            "date": str(r.Date),
            "nbCours": int(r.Nb_Cours),
            "effectifPronote": int(r.Effectif_PRONOTE),
            "isHoliday": bool(r.is_holiday),
            "isUniversityVacation": bool(r.is_university_vacation),
            "isWeekend": bool(r.is_weekend),
            "isRamadan": bool(r.is_ramadan),
            "isM2Internship": bool(r.is_m2_internship),
            "isM1Internship": bool(r.is_m1_internship),
            "isL2Internship": bool(r.is_l2_internship),
        }
        for r in daily.itertuples(index=False)
    ]
    return {"days": days}


def build_prediction_payload(bundle: dict, pred_df, meta: dict) -> dict:
    """Convert trained LightGBM bundle + predictions DataFrame into POST /api/predictions/import payload."""
    vm = bundle.get("val_metrics") or {}
    predictions = [
        {
            "targetDate": str(r.Date),
            "dayOfWeek": str(r.Jour),
            "nbCours": int(r.Nb_Cours),
            "effectifPronote": int(r.Effectif_PRONOTE),
            "estimatedEffectif": int(r.Effectif_Estime),
            "predictedMeals": int(r.Repas_Predits),
            "marginError": int(round(vm.get("mae", 62))) if vm else 62,
            "isOpen": int(r.Nb_Cours) > 0 and int(r.is_weekend) == 0 and int(r.is_holiday) == 0,
            "isHoliday": bool(r.is_holiday),
            "isUniversityVacation": bool(r.is_university_vacation),
            "isWeekend": bool(r.is_weekend),
            "isRamadan": bool(r.is_ramadan),
            "isM2Internship": bool(r.is_m2_internship),
            "isM1Internship": bool(r.is_m1_internship),
            "isL2Internship": bool(r.is_l2_internship),
        }
        for r in pred_df.itertuples(index=False)
    ]

    return {
        "modelName": "LightGBM",
        "modelVersion": "linear_tree_v1",
        "trainMinDate": bundle["train_min_date"],
        "trainMaxDate": bundle["train_max_date"],
        "trainRows": int(bundle["train_rows"]),
        "valMae": float(vm["mae"]) if "mae" in vm else None,
        "valRmse": float(vm["rmse"]) if "rmse" in vm else None,
        "horizonDays": int(meta["predicted_days"]),
        "predictions": predictions,
    }


def parse_args():
    parser = argparse.ArgumentParser(
        description="Synchronise PRONOTE, entraîne LightGBM et envoie les prédictions au serveur NestJS."
    )
    parser.add_argument(
        "--backend-url",
        default=os.getenv("BACKEND_URL", "http://localhost:3000"),
        help="URL du serveur NestJS (défaut : http://localhost:3000)",
    )
    parser.add_argument(
        "--api-key",
        default=os.getenv("INTERNAL_API_KEY", ""),
        help="Clé API interne (header x-api-key)",
    )
    parser.add_argument(
        "--sales",
        default=DEFAULT_SALES_PATH,
        help=f"Historique des ventes (défaut : {DEFAULT_SALES_PATH})",
    )
    parser.add_argument(
        "--clean",
        default=DEFAULT_CLEAN_PATH,
        help=f"Données PRONOTE nettoyées (défaut : {DEFAULT_CLEAN_PATH})",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL_PATH,
        help=f"Modèle LightGBM sauvegardé (défaut : {DEFAULT_MODEL_PATH})",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Prépare et valide les payloads localement sans appeler le serveur NestJS.",
    )
    parser.add_argument(
        "--pull-sales",
        action="store_true",
        help="Récupère les ventes réelles depuis GET /api/sales/export si disponibles.",
    )
    return parser.parse_args()


def _resolve_sales_path(args, base: str, hdrs: dict[str, str]) -> str:
    if not args.pull_sales or args.dry_run:
        return args.sales
    try:
        resp = requests.get(f"{base}/api/sales/export", headers=hdrs, timeout=20)
        resp.raise_for_status()
        rows = resp.json()
        if isinstance(rows, list) and len(rows) >= 10:
            df_sales = pd.DataFrame(rows)
            if "effectif_etudiants" not in df_sales.columns or df_sales["effectif_etudiants"].isna().any():
                daily_tt = aggregate_clean_daily(args.clean)[["Date", "Effectif_PRONOTE"]]
                eff_map = dict(zip(daily_tt["Date"], daily_tt["Effectif_PRONOTE"]))
                if "effectif_etudiants" not in df_sales.columns:
                    df_sales["effectif_etudiants"] = None
                df_sales["effectif_etudiants"] = df_sales["effectif_etudiants"].fillna(
                    df_sales["date"].map(eff_map)
                )
            live_sales_path = os.path.join(DATA_DIR, "live_sales_export.csv")
            df_sales.to_csv(live_sales_path, index=False, encoding="utf-8-sig")
            print(f"Ventes réelles chargées depuis la BDD ({len(df_sales)} jours) -> {live_sales_path}")
            return live_sales_path
    except Exception as exc:
        print(f"Repli sur le fichier local des ventes ({exc})")
    return args.sales


def main():
    args = parse_args()
    if not os.path.exists(args.clean):
        print(f"Fichier PRONOTE nettoyé introuvable : {args.clean}", file=sys.stderr)
        sys.exit(1)

    base = args.backend_url.rstrip("/")
    hdrs = _headers(args.api_key or None)
    sales_path = _resolve_sales_path(args, base, hdrs)

    if not os.path.exists(sales_path):
        print(f"Historique des ventes introuvable : {sales_path}", file=sys.stderr)
        sys.exit(1)

    timetable_payload = build_timetable_payload(args.clean)
    bundle = train_model(sales_path, args.clean, args.model)
    pred_df, meta = predict_future(
        clean_path=args.clean,
        model_path=args.model,
        include_closed=True,
    )
    prediction_payload = build_prediction_payload(bundle, pred_df, meta)

    print(
        f"Payloads prêts : {len(timetable_payload['days'])} jours PRONOTE | "
        f"{len(prediction_payload['predictions'])} prédictions "
        f"(train={prediction_payload['trainRows']} j)"
    )

    if args.dry_run:
        print("Mode --dry-run : aucun envoi HTTP effectué.")
        return

    r_tt = requests.post(
        f"{base}/api/timetables/import",
        json=timetable_payload,
        headers=hdrs,
        timeout=30,
    )
    r_tt.raise_for_status()
    print("Timetables importées :", r_tt.json())

    r_pred = requests.post(
        f"{base}/api/predictions/import",
        json=prediction_payload,
        headers=hdrs,
        timeout=30,
    )
    r_pred.raise_for_status()
    print("Prédictions importées :", r_pred.json())


if __name__ == "__main__":
    main()
