"""CLI entrypoint to train LightGBM and predict future 1-euro CROUS meal sales."""

import argparse
import os
import sys

from src.config import DEFAULT_CLEAN_PATH, DEFAULT_MODEL_PATH, DEFAULT_SALES_PATH
from src.predictor import predict_future, train_model


def parse_args():
    parser = argparse.ArgumentParser(
        description="Entraîne LightGBM sur l'historique des ventes et prédit les prochains jours depuis PRONOTE."
    )
    parser.add_argument(
        "--sales",
        default=DEFAULT_SALES_PATH,
        help=f"Historique CSV/XLSX des ventes (défaut : {DEFAULT_SALES_PATH})",
    )
    parser.add_argument(
        "--clean",
        default=DEFAULT_CLEAN_PATH,
        help=f"Données PRONOTE nettoyées (défaut : {DEFAULT_CLEAN_PATH})",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL_PATH,
        help=f"Chemin du modèle LightGBM sauvegardé (défaut : {DEFAULT_MODEL_PATH})",
    )
    parser.add_argument(
        "--start",
        default=None,
        help="Date de début YYYY-MM-DD (défaut : lendemain de la dernière vente connue)",
    )
    parser.add_argument(
        "--days",
        type=int,
        default=None,
        help="Nombre de jours calendaires futurs à prédire (défaut : tout l'horizon PRONOTE disponible)",
    )
    parser.add_argument(
        "--include-closed",
        action="store_true",
        help="Inclure aussi les jours sans cours (dimanches, vacances sans cours, fériés) avec 0 repas.",
    )
    parser.add_argument(
        "--skip-train",
        action="store_true",
        help="Utiliser le modèle déjà sauvegardé sans le ré-entraîner.",
    )
    return parser.parse_args()


def main():
    args = parse_args()
    if not os.path.exists(args.clean):
        print(f"Fichier PRONOTE nettoyé introuvable : {args.clean}", file=sys.stderr)
        sys.exit(1)

    if not args.skip_train or not os.path.exists(args.model):
        if not os.path.exists(args.sales):
            print(f"Historique des ventes introuvable : {args.sales}", file=sys.stderr)
            sys.exit(1)
        bundle = train_model(args.sales, args.clean, args.model)
        print(
            f"Modèle LightGBM entraîné : {bundle['train_rows']} jours "
            f"({bundle['train_min_date']} -> {bundle['train_max_date']}) -> {args.model}"
        )
        vm = bundle["val_metrics"]
        if vm:
            print(
                f"Validation chronologique ({vm['val_start']} -> {vm['val_end']}, {vm['val_days']} j) : "
                f"MAE = {vm['mae']:.2f} repas/j | RMSE = {vm['rmse']:.2f} | "
                f"Total mois réel vs prédit = {vm['actual_sum']} vs {vm['pred_sum']}"
            )
        print(
            f"Calibration PRONOTE -> campus : {bundle['overlap_days']} jours communs "
            f"(MAE = {bundle['cal_mae']:.1f} étudiants)"
            if bundle["cal_mae"] is not None
            else f"Calibration PRONOTE par défaut (ratio={bundle['fallback_ratio']:.2f})"
        )

    pred_df, meta = predict_future(
        clean_path=args.clean,
        model_path=args.model,
        start_date=args.start,
        days=args.days,
        include_closed=args.include_closed,
    )

    print(
        f"\nHorizon disponible dans PRONOTE après {meta['train_max_date']} : "
        f"{meta['total_future_course_days']} jours de cours "
        f"sur {meta['total_future_calendar_days']} jours calendaires "
        f"(du {meta['start_date']} au {meta['max_pronote_date']})"
    )
    print(f"Sorties écrites ({meta['predicted_days']} lignes) :")
    print(f"  CSV  : {meta['csv_path']}")
    print(f"  XLSX : {meta['xlsx_path']}")
    print(f"  PDF  : {meta['pdf_path']}")

    if not pred_df.empty:
        print("\nAperçu des 15 prochains jours de cours prédits :")
        print(
            pred_df[["Date", "Jour", "Nb_Cours", "Effectif_PRONOTE", "Effectif_Estime", "Repas_Predits"]]
            .head(15)
            .to_string(index=False)
        )


if __name__ == "__main__":
    main()
