"""Configuration constants for the PRONOTE EDT scraper."""

import os
import re

TEST_MODE = os.getenv("TEST_MODE", "false").lower() in {"1", "true", "yes"}  # False = TOUTES les formations, toute l'année. (True = 1 formation, 2 semaines)
URL = "https://edt-univ-evry.pronote-campus.net/hp/invite"
ACADEMIC_YEAR = 2026      # EDT 2026/2027 : sept-déc = 2026, janv-août = 2027
CONCURRENCY = 3           # nombre de formations traitées en parallèle
FORMATION_TIMEOUT = 90 * 60   # secondes max par formation
HOVER_ALL = False         # False = 1 survol par cours/groupe distinct (rapide : ~1-2 h au total)
                          # True  = survole CHAQUE case (très lent : plusieurs heures)
MAX_HOVERS = 100_000      # garde-fou

# Toutes les formations, regroupées par niveau (noms au format PRONOTE).
# Le choix dans la liste déroulante est "approximatif" : tirets, accents et
# majuscules n'ont pas d'importance.
FORMATIONS = {
    "L1": ["L1 Sc. pour l'ingénieur - FI"],
    "L2": ["L2 Sc. pour l'ingénieur - FI"],
    "L3": [
        "L3 SPI - Electro. auto. - FI",
        "L3 SPI - Génie mécanique - FI",
        "L3 SPI - Ingé. systèmes - FI",
        "L3 SPI - SPI apprentis. - FA",
    ],
    "M1": [
        "M1 EEEA - FA",
        "M1 EEEA - FI",
        "M1 EEEA - International - FI",
        "M1 ISC - Voie industrie - FA",
        "M1 ISC - Voie industrie - FI",
        "M1 Mécanique - ISM - FA",
        "M1 Mécanique - ISM - FI",
    ],
    "M2": [
        "M2 EEEA - ISAS - FI",
        "M2 EEEA - MMVAI - FI",
        "M2 EEEA - SAAS - FI",
        "M2 EEEA - SIAA - FA",
        "M2 EEEA - SIAA - FI",
        "M2 EEEA - Syst. auto. mob - FI",
        "M2 ISC - Ingé syst indu a - FI",
        "M2 ISC - Systèmes indust. - FA",
        "M2 ISC - Systèmes indust. - FI",
        "M2 Design - Ingé. design - FI",
        "M2 Mécanique - ICMM - FA",
        "M2 Mécanique - ICMM - FI",
        "M2 Mécanique - IDI - FI",
        "M2 Mécanique - MMF - FI",
    ],
}

ALL_WEEKS = list(range(35, 54)) + list(range(1, 35))

if TEST_MODE:
    FORMATION_LIST = ["M2 ISC - Ingé syst indu a - FI"]
    WEEKS = [48, 49]
    OUT = "edt_TEST"
else:
    FORMATION_LIST = [f for lst in FORMATIONS.values() for f in lst]
    WEEKS = ALL_WEEKS
    OUT = "edt_toutes_formations"

# Colonnes du fichier brut : TOUT (avant nettoyage)
COLUMNS = [
    "Formation", "Promotion_PRONOTE", "Niveau", "Semaine", "Date", "Jour",
    "Heure", "Matière", "Type", "Salle", "Code", "Professeur", "Effectif",
    "Détail", "Popup", "Meta",
]
# Colonnes finales nettoyées + enrichies pour l'entraînement du modèle
CLEAN_COLUMNS = [
    "Date",
    "Effectif",
    "is_holiday",
    "is_university_vacation",
    "is_weekend",
    "is_ramadan",
    "is_m2_internship",
    "is_m1_internship",
    "is_l2_internship",
]
DEDUP = ["Formation", "Date", "Heure", "Matière", "Type", "Code", "Salle"]

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
RAW_DIR = os.path.join(DATA_DIR, "brute")
CLEAN_DIR = os.path.join(DATA_DIR, "nettoye")
PREDS_DIR = os.path.join(DATA_DIR, "predictions")
MODELS_DIR = os.path.join(BASE_DIR, "models")
DEFAULT_SALES_PATH = os.path.join(BASE_DIR, "test data ", "historique_ventes_repas_1euro_training.csv")
DEFAULT_CLEAN_PATH = os.path.join(CLEAN_DIR, f"{OUT}_nettoye.csv")
DEFAULT_MODEL_PATH = os.path.join(MODELS_DIR, "lgbm_repas_1euro.joblib")

ROOM_RE = re.compile(r"^[A-Z]{2,5}(-[A-Za-z0-9]+){2,}$")   # ex: PEL-HALLB-BX4
TYPE_RE = re.compile(r"^[A-Z]{2,5}$")                       # CM, TD, TP...
CODE_RE = re.compile(r"^[A-Z0-9]{6,}\b.* - ")               # ex: G9AV121C01 - CM GR 01 ...
MONTHS = {
    "janvier": 1, "fevrier": 2, "mars": 3, "avril": 4, "mai": 5, "juin": 6,
    "juillet": 7, "aout": 8, "septembre": 9, "octobre": 10,
    "novembre": 11, "decembre": 12,
}

SNAP_MIN = 15      # arrondi des horaires (créneaux univ. : 8h30, 10h45, 14h00...)
