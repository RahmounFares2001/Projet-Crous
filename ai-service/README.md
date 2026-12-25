# AI Service — PRONOTE EDT Scraper, Cleaner & LightGBM Meal Predictor

Scraper Playwright pour extraire les emplois du temps PRONOTE (Université d'Évry), générer un dataset nettoyé et enrichi (`Date`, `Effectif` + calendrier/stages), puis prédire les ventes de repas à 1 € avec **LightGBM**.

## Structure

```
ai-service/
├── main.py                  # Scraping + nettoyage + enrichissement calendrier -> data/brute/ & data/nettoye/
├── clean.py                 # Script CLI autonome pour nettoyer un export brut sans re-scraper
├── predict.py               # Entraînement LightGBM + prédictions journalières -> models/ & data/predictions/
├── requirements.txt         # Dépendances Python
├── data/                    # brute/, nettoye/, predictions/ et .cache/
├── models/                  # Modèle LightGBM sauvegardé (lgbm_repas_1euro.joblib)
└── src/
    ├── __init__.py
    ├── config.py            # Configuration, formations, chemins et colonnes
    ├── utils.py             # Normalisation, correspondance des options, dates et infobulles
    ├── scraper.py           # Helpers Playwright, extraction DOM et parsing de la grille
    ├── cleaner.py           # Pipeline de nettoyage + export CSV/XLSX/PDF
    ├── calendar_features.py # Jours fériés, vacances Zone C, week-ends, Ramadan, stages M2/M1/L2
    └── predictor.py         # Entraînement LightGBM, calibration PRONOTE et prévisions futures
```

## Installation

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
playwright install-deps chromium
```

## Exécution

### 1. Scraping complet + nettoyage + enrichissement
```bash
.venv/bin/python main.py
```

### 2. Re-nettoyer sans re-scraper
```bash
.venv/bin/python clean.py
```

### 3. Entraîner LightGBM et prédire les repas futurs
```bash
.venv/bin/python predict.py
# Ou uniquement sur les 30 prochains jours (1 mois) :
.venv/bin/python predict.py --days 30 --include-closed
```

### 4. Synchroniser PRONOTE et les prédictions vers le backend NestJS
```bash
.venv/bin/python sync_backend.py --backend-url http://localhost:3000
# Tester sans appeler le serveur :
.venv/bin/python sync_backend.py --dry-run
```
