"""Calendar feature enrichment (no database storage): holidays, Zone C vacations, Ramadan."""

import argparse
from datetime import date, datetime, timedelta
import json
import os
import sys
from zoneinfo import ZoneInfo

from hijridate import Gregorian
import pandas as pd
import requests

HOLIDAYS_URL = "https://calendrier.api.gouv.fr/jours-feries/metropole.json"
VACATIONS_URL = (
    "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/"
    "fr-en-calendrier-scolaire/records"
)
PARIS_TZ = ZoneInfo("Europe/Paris")
CALENDAR_COLUMNS = [
    "is_holiday",
    "is_university_vacation",
    "is_weekend",
    "is_ramadan",
    "is_m2_internship",
    "is_m1_internship",
    "is_l2_internship",
]

_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_CACHE_DIR = os.path.join(_BASE_DIR, "data", ".cache")
_HOLIDAYS_CACHE_FILE = os.path.join(_CACHE_DIR, "jours_feries_metropole.json")
_VACATIONS_CACHE_FILE = os.path.join(_CACHE_DIR, "zone_c_vacations.json")
_INTERNSHIP_CACHE_FILE = os.path.join(_CACHE_DIR, "internship_dates.json")
_CACHE_MAX_AGE = timedelta(days=30)

# Fallback officiel Zone C (Académie de Versailles / Université Évry Paris-Saclay)
_FALLBACK_ZONE_C_RANGES = [
    # 2025-2026
    (date(2025, 10, 18), date(2025, 11, 2)),
    (date(2025, 12, 20), date(2026, 1, 4)),
    (date(2026, 2, 21), date(2026, 3, 8)),
    (date(2026, 4, 18), date(2026, 5, 3)),
    (date(2026, 7, 4), date(2026, 8, 31)),
    # 2026-2027
    (date(2026, 10, 17), date(2026, 11, 1)),
    (date(2026, 12, 19), date(2027, 1, 3)),
    (date(2027, 2, 6), date(2027, 2, 21)),
    (date(2027, 4, 3), date(2027, 4, 18)),
    (date(2027, 5, 7), date(2027, 5, 7)),
    (date(2027, 7, 3), date(2027, 8, 31)),
    # 2027-2028
    (date(2027, 10, 16), date(2027, 10, 31)),
    (date(2027, 12, 18), date(2028, 1, 2)),
    (date(2028, 2, 19), date(2028, 3, 5)),
    (date(2028, 4, 15), date(2028, 4, 30)),
    (date(2028, 5, 25), date(2028, 5, 28)),
    (date(2028, 7, 8), date(2028, 8, 31)),
]

_MEM_HOLIDAYS: set[date] | None = None
_MEM_VACATIONS: list[tuple[date, date]] | None = None


def _is_cache_fresh(path: str) -> bool:
    if not os.path.exists(path):
        return False
    mtime = datetime.fromtimestamp(os.path.getmtime(path))
    return (datetime.now() - mtime) < _CACHE_MAX_AGE


def _read_json(path: str):
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _write_json(path: str, payload) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)


def get_french_holidays(use_cache: bool = True) -> set[date]:
    """Return a set of French metropolitan public holiday dates."""
    global _MEM_HOLIDAYS
    if use_cache and _MEM_HOLIDAYS is not None:
        return _MEM_HOLIDAYS

    raw = None
    if use_cache and _is_cache_fresh(_HOLIDAYS_CACHE_FILE):
        raw = _read_json(_HOLIDAYS_CACHE_FILE)
    else:
        try:
            resp = requests.get(HOLIDAYS_URL, timeout=10)
            resp.raise_for_status()
            raw = resp.json()
            _write_json(_HOLIDAYS_CACHE_FILE, raw)
        except Exception:
            if os.path.exists(_HOLIDAYS_CACHE_FILE):
                raw = _read_json(_HOLIDAYS_CACHE_FILE)
            else:
                raise

    _MEM_HOLIDAYS = {date.fromisoformat(d) for d in raw.keys()}
    return _MEM_HOLIDAYS


def _parse_paris_range(start_iso: str, end_iso: str) -> tuple[date, date]:
    start_d = datetime.fromisoformat(start_iso).astimezone(PARIS_TZ).date()
    end_d = datetime.fromisoformat(end_iso).astimezone(PARIS_TZ).date()
    if end_d <= start_d:
        return (start_d, start_d)
    # end_date in education.gouv.fr is midnight on the day classes resume
    return (start_d, end_d - timedelta(days=1))


def get_university_vacations(use_cache: bool = True) -> list[tuple[date, date]]:
    """Return inclusive (start_date, end_date) vacation ranges for Université Évry (Zone C)."""
    global _MEM_VACATIONS
    if use_cache and _MEM_VACATIONS is not None:
        return _MEM_VACATIONS

    records = None
    if use_cache and _is_cache_fresh(_VACATIONS_CACHE_FILE):
        records = _read_json(_VACATIONS_CACHE_FILE)
    else:
        try:
            resp = requests.get(
                VACATIONS_URL,
                params={
                    "where": 'zones="Zone C" AND location="Versailles"',
                    "limit": 100,
                },
                timeout=10,
            )
            resp.raise_for_status()
            records = resp.json().get("results", [])
            if records:
                _write_json(_VACATIONS_CACHE_FILE, records)
        except Exception:
            if os.path.exists(_VACATIONS_CACHE_FILE):
                records = _read_json(_VACATIONS_CACHE_FILE)

    ranges: list[tuple[date, date]] = []
    if records:
        for rec in records:
            s_iso = rec.get("start_date")
            e_iso = rec.get("end_date")
            if s_iso and e_iso:
                ranges.append(_parse_paris_range(s_iso, e_iso))

    _MEM_VACATIONS = sorted(set(ranges)) if ranges else list(_FALLBACK_ZONE_C_RANGES)
    return _MEM_VACATIONS


def is_ramadan_date(d: date) -> bool:
    """Return True if Gregorian date `d` falls in Hijri month 9 (Ramadan)."""
    return Gregorian(d.year, d.month, d.day).to_hijri().month == 9


def is_weekend_date(d: date) -> bool:
    """Return True if `d` is Saturday (5) or Sunday (6)."""
    return d.weekday() >= 5


def is_m2_internship_date(d: date) -> bool:
    """M2 end-of-studies internships at Université Évry generally run Feb 1 - Aug 31."""
    return 2 <= d.month <= 8


def is_m1_internship_date(d: date) -> bool:
    """M1 internships at Université Évry generally run Apr 1 - Aug 31."""
    return 4 <= d.month <= 8


def infer_l2_internship_start(df: pd.DataFrame | None = None, persist: bool = True) -> date | None:
    """Infer L2 internship start as (last L2 course date + 1 day) from scraped data or cache."""
    if df is not None and not df.empty:
        l2_mask = pd.Series(False, index=df.index)
        if "Niveau" in df.columns:
            l2_mask = df["Niveau"].astype(str).str.strip().str.upper() == "L2"
        elif "Formation" in df.columns:
            l2_mask = df["Formation"].astype(str).str.strip().str.upper().str.startswith("L2")

        if l2_mask.any():
            date_col = _find_date_column(df)
            l2_dates = pd.to_datetime(df.loc[l2_mask, date_col], errors="coerce").dt.date.dropna()
            if not l2_dates.empty:
                start_d = l2_dates.max() + timedelta(days=1)
                if persist:
                    _write_json(_INTERNSHIP_CACHE_FILE, {"l2_internship_start": start_d.isoformat()})
                return start_d

    if os.path.exists(_INTERNSHIP_CACHE_FILE):
        try:
            cached = _read_json(_INTERNSHIP_CACHE_FILE)
            raw_val = cached.get("l2_internship_start")
            if raw_val:
                return date.fromisoformat(raw_val)
        except Exception:
            pass
    return None


def is_l2_internship_date(d: date, l2_start: date | None = None) -> bool:
    """Return True if `d` falls in L2 internship period (computed end-of-L2+1..Aug 31, fallback May 1)."""
    if l2_start is not None and d.year == l2_start.year:
        return l2_start <= d <= date(d.year, 8, 31)
    if l2_start is not None and d.year == l2_start.year - 1:
        return False
    return 5 <= d.month <= 8


def _find_date_column(df: pd.DataFrame) -> str:
    for candidate in ("Date", "date"):
        if candidate in df.columns:
            return candidate
    for col in df.columns:
        if col.lower() == "date":
            return col
    raise ValueError("Le DataFrame doit contenir une colonne 'Date' ou 'date'.")


def add_calendar_features(
    df: pd.DataFrame,
    l2_internship_start: date | None = None,
) -> pd.DataFrame:
    """Append binary calendar features (holiday, vacation, weekend, Ramadan, M2/M1/L2 internships)."""
    if df is None:
        raise ValueError("df ne peut pas être None.")

    result = df.copy()
    if result.empty:
        for col in CALENDAR_COLUMNS:
            result[col] = pd.Series(dtype="int64")
        return result

    date_col = _find_date_column(result)
    parsed = pd.to_datetime(result[date_col], errors="coerce").dt.date

    if l2_internship_start is None:
        l2_internship_start = infer_l2_internship_start(result, persist=False)

    holidays = get_french_holidays()
    vacations = get_university_vacations()

    unique_dates = {d for d in parsed.dropna()}
    holiday_map = {d: int(d in holidays) for d in unique_dates}
    vacation_map = {
        d: int(any(start <= d <= end for start, end in vacations))
        for d in unique_dates
    }
    weekend_map = {d: int(is_weekend_date(d)) for d in unique_dates}
    ramadan_map = {d: int(is_ramadan_date(d)) for d in unique_dates}
    m2_stage_map = {d: int(is_m2_internship_date(d)) for d in unique_dates}
    m1_stage_map = {d: int(is_m1_internship_date(d)) for d in unique_dates}
    l2_stage_map = {d: int(is_l2_internship_date(d, l2_internship_start)) for d in unique_dates}

    result["is_holiday"] = parsed.map(holiday_map).fillna(0).astype("int64")
    result["is_university_vacation"] = parsed.map(vacation_map).fillna(0).astype("int64")
    result["is_weekend"] = parsed.map(weekend_map).fillna(0).astype("int64")
    result["is_ramadan"] = parsed.map(ramadan_map).fillna(0).astype("int64")
    result["is_m2_internship"] = parsed.map(m2_stage_map).fillna(0).astype("int64")
    result["is_m1_internship"] = parsed.map(m1_stage_map).fillna(0).astype("int64")
    result["is_l2_internship"] = parsed.map(l2_stage_map).fillna(0).astype("int64")
    return result


def _cli():
    parser = argparse.ArgumentParser(
        description="Enrichit un fichier CSV/XLSX déjà nettoyé avec is_holiday, is_university_vacation, is_ramadan."
    )
    default_input = os.path.join(_BASE_DIR, "data", "edt_toutes_formations_clean.csv")
    parser.add_argument(
        "input_file",
        nargs="?",
        default=default_input,
        help=f"Fichier CSV/XLSX d'entrée contenant une colonne Date (défaut : {default_input})",
    )
    parser.add_argument(
        "-o",
        "--output-csv",
        default=None,
        help="Fichier CSV de sortie (défaut : écrase ou écrit *_enriched.csv)",
    )
    args = parser.parse_args()

    if not os.path.exists(args.input_file):
        print(f"Fichier introuvable : {args.input_file}", file=sys.stderr)
        sys.exit(1)

    ext = os.path.splitext(args.input_file)[1].lower()
    df = pd.read_excel(args.input_file) if ext in {".xlsx", ".xls"} else pd.read_csv(args.input_file)
    enriched = add_calendar_features(df)

    base, _ = os.path.splitext(args.input_file)
    out_csv = args.output_csv or f"{base}_enriched.csv"
    enriched.to_csv(out_csv, index=False, encoding="utf-8-sig")
    print(f"Enrichissement terminé : {len(enriched)} lignes -> {out_csv}")
    print(enriched.head(10).to_string(index=False))


if __name__ == "__main__":
    _cli()
