"""Standalone CLI script to clean an existing scraped CSV/XLSX file for ML training."""

import argparse
import os
import sys

from src.cleaner import clean_file
from src.config import OUT, RAW_DIR


def parse_args():
    default_input = os.path.join(RAW_DIR, f"{OUT}_brute.csv")
    parser = argparse.ArgumentParser(
        description="Nettoie un export PRONOTE brut en nouveaux fichiers nettoyés sans re-scraper."
    )
    parser.add_argument(
        "input_file",
        nargs="?",
        default=default_input,
        help=f"Chemin vers le fichier CSV ou XLSX brut (défaut : {default_input})",
    )
    parser.add_argument(
        "-o",
        "--output-csv",
        default=None,
        help="Chemin de sortie CSV nettoyé (défaut : <nom>_nettoye.csv)",
    )
    parser.add_argument(
        "--output-xlsx",
        default=None,
        help="Chemin de sortie XLSX nettoyé (défaut : <nom>_nettoye.xlsx)",
    )
    parser.add_argument(
        "--output-pdf",
        default=None,
        help="Chemin de sortie PDF nettoyé (défaut : <nom>_nettoye.pdf)",
    )
    parser.add_argument(
        "--aggregate",
        action="store_true",
        help="Sommer les effectifs par Date au lieu de garder toutes les lignes.",
    )
    return parser.parse_args()


def main():
    args = parse_args()
    if not os.path.exists(args.input_file):
        print(f"Fichier introuvable : {args.input_file}", file=sys.stderr)
        sys.exit(1)

    raw_df, clean_df, csv_out, xlsx_out, pdf_out = clean_file(
        args.input_file,
        output_csv=args.output_csv,
        output_xlsx=args.output_xlsx,
        output_pdf=args.output_pdf,
        aggregate=args.aggregate,
    )
    print(f"Nettoyage terminé : {len(raw_df)} lignes brutes -> {len(clean_df)} lignes propres")
    print(f"CSV  : {csv_out}")
    print(f"XLSX : {xlsx_out}")
    print(f"PDF  : {pdf_out}")
    if not clean_df.empty:
        print("\nAperçu :")
        for row in clean_df.head(10).itertuples(index=False):
            print(
                f"Date: {row.Date} Effectif: {row.Effectif} "
                f"holiday:{row.is_holiday} vac:{row.is_university_vacation} "
                f"wknd:{row.is_weekend} ramadan:{row.is_ramadan} "
                f"m2_stage:{row.is_m2_internship} m1_stage:{row.is_m1_internship} "
                f"l2_stage:{row.is_l2_internship}"
            )


if __name__ == "__main__":
    main()
