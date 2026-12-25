"""Entrypoint for scraping PRONOTE timetables and outputting model-ready cleaned data."""

import asyncio
import os
import sys

if "--test" in sys.argv:
    os.environ["TEST_MODE"] = "true"

import pandas as pd
from playwright.async_api import async_playwright

from src.cleaner import clean_dataframe, save_clean_outputs
from src.config import (
    CLEAN_DIR,
    COLUMNS,
    CONCURRENCY,
    DATA_DIR,
    DEDUP,
    FORMATION_LIST,
    FORMATION_TIMEOUT,
    OUT,
    RAW_DIR,
    TEST_MODE,
    WEEKS,
)
from src.scraper import scrape_formation


async def main():
    clean_only = "--clean-only" in sys.argv
    fresh_scrape = "--fresh" in sys.argv
    os.makedirs(RAW_DIR, exist_ok=True)
    os.makedirs(CLEAN_DIR, exist_ok=True)

    raw_csv_path = os.path.join(RAW_DIR, f"{OUT}_brute.csv")
    raw_xlsx_path = os.path.join(RAW_DIR, f"{OUT}_brute.xlsx")
    legacy_raw_csv = os.path.join(DATA_DIR, f"{OUT}_raw.csv")
    if not os.path.exists(raw_csv_path) and os.path.exists(legacy_raw_csv):
        os.replace(legacy_raw_csv, raw_csv_path)

    clean_csv_path = os.path.join(CLEAN_DIR, f"{OUT}_nettoye.csv")
    clean_xlsx_path = os.path.join(CLEAN_DIR, f"{OUT}_nettoye.xlsx")
    clean_pdf_path = os.path.join(CLEAN_DIR, f"{OUT}_nettoye.pdf")

    if (TEST_MODE or fresh_scrape) and not clean_only and os.path.exists(raw_csv_path):
        if fresh_scrape:
            os.replace(raw_csv_path, raw_csv_path + ".bak")
        else:
            os.remove(raw_csv_path)

    done = set()
    if os.path.exists(raw_csv_path):                         # reprise après interruption
        old = pd.read_csv(raw_csv_path)
        if set(COLUMNS) - set(old.columns):                  # ancien format (moins de colonnes)
            os.replace(raw_csv_path, raw_csv_path + ".old")
            print("Ancien fichier au format différent renommé en", raw_csv_path + ".old")
        else:
            done = set(old["Formation"])
        print(f"Reprise : {len(done)} formation(s) déjà faites.")

    todo = [] if clean_only else [f for f in FORMATION_LIST if f not in done]
    if clean_only:
        print(f"Mode --clean-only : nettoyage depuis {raw_csv_path} sans scraping.")
    else:
        print(f"TEST_MODE={TEST_MODE} : {len(todo)} formation(s) à traiter, {len(WEEKS)} semaines chacune.")
        for f in todo:
            print("   -", f)

    sem, failed = asyncio.Semaphore(CONCURRENCY), []
    if todo:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True, args=["--no-sandbox"])

            async def worker(label):
                async with sem:
                    last_err = None
                    for attempt in range(1, 3):
                        try:
                            df = await asyncio.wait_for(scrape_formation(browser, label), FORMATION_TIMEOUT)
                            if df.empty:
                                raise RuntimeError("aucun cours trouvé")
                            df.reindex(columns=COLUMNS).to_csv(
                                raw_csv_path,
                                mode="a",
                                header=not os.path.exists(raw_csv_path),
                                index=False,
                                encoding="utf-8-sig",
                            )
                            return
                        except Exception as e:
                            last_err = e
                            print(f"[{label}] ÉCHEC (tentative {attempt}/2) : {repr(e)[:400]}")
                            if attempt < 2:
                                await asyncio.sleep(5)
                    failed.append(label)
                    print(f"[{label}] ABANDON après 2 tentatives : {repr(last_err)[:400]}")

            await asyncio.gather(*(worker(l) for l in todo))
            await browser.close()

    if not os.path.exists(raw_csv_path):
        print("Aucun résultat.")
        return None, failed

    raw_df = pd.read_csv(raw_csv_path)
    raw_df = raw_df.drop_duplicates(subset=DEDUP)
    raw_df.to_csv(raw_csv_path, index=False, encoding="utf-8-sig")
    raw_df.to_excel(raw_xlsx_path, index=False)

    clean_df = clean_dataframe(raw_df)
    save_clean_outputs(clean_df, clean_csv_path, clean_xlsx_path, clean_pdf_path)

    print(f"\nBrut    : {len(raw_df)} lignes -> {raw_csv_path} et {raw_xlsx_path}")
    print(f"Nettoyé : {len(clean_df)} lignes -> {clean_csv_path}, {clean_xlsx_path} et {clean_pdf_path}")
    if failed:
        print("Formations en échec (relance le script : seules celles-ci seront refaites) :", failed)
    return clean_df, failed


if __name__ == "__main__":
    df, failed = asyncio.run(main())
    if df is not None and not df.empty:
        print("\nAperçu des données nettoyées :")
        for row in df.head(10).itertuples(index=False):
            print(
                f"Date: {row.Date} Effectif: {row.Effectif} "
                f"holiday:{row.is_holiday} vac:{row.is_university_vacation} "
                f"wknd:{row.is_weekend} ramadan:{row.is_ramadan} "
                f"m2_stage:{row.is_m2_internship} m1_stage:{row.is_m1_internship} "
                f"l2_stage:{row.is_l2_internship}"
            )
        print("\n", df.head(20))
