# AI Service — PRONOTE EDT Scraper & Data Cleaner

Scraper Playwright pour extraire les emplois du temps PRONOTE (Université d'Évry) et générer directement un dataset nettoyé et enrichi (`Date`, `Heure`, `Effectif`, `is_holiday`, `is_university_vacation`, `is_ramadan`) prêt pour l'entraînement du modèle.

## Structure

```
ai-service/
├── main.py                  # Scraping + nettoyage + enrichissement calendrier -> data/*_clean.{csv,xlsx,pdf}
├── clean.py                 # Script CLI autonome pour nettoyer & enrichir un export brut sans re-scraper
├── requirements.txt         # Dépendances Python
├── data/                    # Fichiers générés (*_raw.csv, *_clean.{csv,xlsx,pdf}) et .cache/
└── src/
    ├── __init__.py
    ├── config.py            # Configuration, liste des formations, colonnes et regex
    ├── utils.py             # Normalisation, correspondance des options, dates et infobulles
    ├── scraper.py           # Helpers Playwright, extraction DOM et parsing de la grille
    ├── cleaner.py           # Pipeline de nettoyage + export CSV/XLSX/PDF
    └── calendar_features.py # Enrichissement calendrier (is_holiday, is_university_vacation, is_ramadan)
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
*(Ajouter `--test` pour tester rapidement sur 1 formation et 2 semaines.)*

### 2. Relancer uniquement le nettoyage + enrichissement (sans re-scraper PRONOTE)
Sur le fichier brut déjà scrapé :
```bash
.venv/bin/python clean.py data/edt_toutes_formations_raw.csv
```

Ou enrichir uniquement un CSV déjà nettoyé :
```bash
.venv/bin/python -m src.calendar_features data/edt_toutes_formations_clean.csv
```
