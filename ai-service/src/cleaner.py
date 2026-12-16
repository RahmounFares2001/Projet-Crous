"""Data cleaning pipeline: preserve Date/Effectif rows, calendar enrichment, and PDF export."""

import os
import re

import pandas as pd
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .calendar_features import add_calendar_features, infer_l2_internship_start
from .config import CLEAN_COLUMNS, CLEAN_DIR, RAW_DIR


def parse_effectif(value):
    """Parse Effectif into a strictly positive integer, or None if invalid/missing."""
    if pd.isna(value):
        return None
    if isinstance(value, (int, float)):
        val = int(round(value))
        return val if val > 0 else None
    text = str(value).strip()
    if not text:
        return None
    try:
        val = int(round(float(text.replace(",", "."))))
        return val if val > 0 else None
    except ValueError:
        m = re.search(r"\d+", text)
        if not m:
            return None
        val = int(m.group(0))
        return val if val > 0 else None


def clean_dataframe(df, aggregate=False):
    """Clean raw rows keeping Date and Effectif (unaggregated by default) and append calendar features."""
    if df is None or df.empty:
        return pd.DataFrame(columns=CLEAN_COLUMNS)

    work = df.copy()
    base_cols = ["Date", "Effectif"]
    for col in base_cols:
        if col not in work.columns:
            raise ValueError(f"Colonne requise manquante pour le nettoyage : {col}")

    parsed_dates = pd.to_datetime(work["Date"].astype(str).str.strip(), format="%Y-%m-%d", errors="coerce")
    work["Date"] = parsed_dates.dt.strftime("%Y-%m-%d")
    work["Effectif"] = work["Effectif"].apply(parse_effectif)

    work = work.dropna(subset=["Date", "Effectif"]).copy()
    if work.empty:
        return pd.DataFrame(columns=CLEAN_COLUMNS)

    work["Effectif"] = work["Effectif"].astype("int64")
    l2_internship_start = infer_l2_internship_start(work, persist=True)

    clean_df = work[base_cols].copy()
    if aggregate:
        clean_df = clean_df.groupby(["Date"], as_index=False)["Effectif"].sum()

    clean_df = clean_df.sort_values(by=["Date", "Effectif"]).reset_index(drop=True)
    clean_df = add_calendar_features(clean_df, l2_internship_start=l2_internship_start)
    return clean_df[CLEAN_COLUMNS]


def load_table(path):
    """Load a CSV or Excel file into a DataFrame."""
    ext = os.path.splitext(path)[1].lower()
    if ext in {".xlsx", ".xls"}:
        return pd.read_excel(path)
    return pd.read_csv(path)


def export_clean_pdf(clean_df, pdf_path):
    """Export the cleaned and enriched DataFrame to a formatted PDF table."""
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
        Paragraph("Emploi du temps nettoyé — Données d'entraînement (CROUS)", styles["Title"]),
        Spacer(1, 8),
    ]

    if clean_df.empty:
        elements.append(Paragraph("Aucune donnée valide disponible.", styles["Normal"]))
    else:
        summary = (
            f"Total lignes : {len(clean_df)} | "
            f"Période : {clean_df['Date'].min()} au {clean_df['Date'].max()} | "
            f"Effectif min/moy/max : {clean_df['Effectif'].min()} / "
            f"{clean_df['Effectif'].mean():.1f} / {clean_df['Effectif'].max()}<br/>"
            f"Fériés : {int(clean_df['is_holiday'].sum())} | "
            f"Vacances univ. : {int(clean_df['is_university_vacation'].sum())} | "
            f"Week-ends : {int(clean_df['is_weekend'].sum())} | "
            f"Ramadan : {int(clean_df['is_ramadan'].sum())} | "
            f"Stage M2 : {int(clean_df['is_m2_internship'].sum())} | "
            f"Stage M1 : {int(clean_df['is_m1_internship'].sum())} | "
            f"Stage L2 : {int(clean_df['is_l2_internship'].sum())}"
        )
        elements.append(Paragraph(summary, styles["Normal"]))
        elements.append(Spacer(1, 10))

        header = [
            "Date",
            "Effectif",
            "Holiday",
            "UnivVac",
            "Weekend",
            "Ramadan",
            "StageM2",
            "StageM1",
            "StageL2",
        ]
        rows = [header] + [
            [
                str(r.Date),
                str(r.Effectif),
                str(r.is_holiday),
                str(r.is_university_vacation),
                str(r.is_weekend),
                str(r.is_ramadan),
                str(r.is_m2_internship),
                str(r.is_m1_internship),
                str(r.is_l2_internship),
            ]
            for r in clean_df.itertuples(index=False)
        ]
        table = Table(rows, colWidths=[72, 54, 52, 56, 58, 58, 56, 56, 56], repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                    ("FONTSIZE", (0, 1), (-1, -1), 8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(table)

    doc.build(elements)


def save_clean_outputs(clean_df, csv_path, xlsx_path=None, pdf_path=None):
    """Persist cleaned DataFrame to CSV (and optionally XLSX and PDF)."""
    os.makedirs(os.path.dirname(os.path.abspath(csv_path)), exist_ok=True)
    clean_df.to_csv(csv_path, index=False, encoding="utf-8-sig")
    if xlsx_path:
        os.makedirs(os.path.dirname(os.path.abspath(xlsx_path)), exist_ok=True)
        clean_df.to_excel(xlsx_path, index=False)
    if pdf_path:
        export_clean_pdf(clean_df, pdf_path)


def clean_file(input_path, output_csv=None, output_xlsx=None, output_pdf=None, aggregate=False):
    """Load raw CSV/XLSX from disk, clean it, and write separate clean CSV/XLSX/PDF outputs."""
    raw_df = load_table(input_path)
    clean_df = clean_dataframe(raw_df, aggregate=aggregate)

    abs_input = os.path.abspath(input_path)
    input_dir = os.path.dirname(abs_input)
    stem, _ = os.path.splitext(os.path.basename(abs_input))
    for suffix in ("_brute", "_raw"):
        if stem.endswith(suffix):
            stem = stem[: -len(suffix)]
            break

    out_dir = CLEAN_DIR if input_dir == os.path.abspath(RAW_DIR) else input_dir
    base = os.path.join(out_dir, f"{stem}_nettoye")
    csv_out = output_csv or f"{base}.csv"
    xlsx_out = output_xlsx or f"{base}.xlsx"
    pdf_out = output_pdf or f"{base}.pdf"

    save_clean_outputs(clean_df, csv_out, xlsx_out, pdf_out)
    return raw_df, clean_df, csv_out, xlsx_out, pdf_out
