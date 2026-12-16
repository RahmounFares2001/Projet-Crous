"""Text normalization, date conversion, and tooltip parsing helpers."""

import difflib
import re
import unicodedata

from .config import ACADEMIC_YEAR, MONTHS


def norm(s):
    """minuscules, sans accents, sans ponctuation : 'Ingé. – FI' -> 'inge fi'."""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def tokens_match(a_tokens, b_tokens):
    """Chaque mot de a existe dans b (égal, ou abréviation : 'inge' ~ 'ingenieur')."""
    return all(
        any(
            a == b or (min(len(a), len(b)) >= 3 and (a.startswith(b) or b.startswith(a)))
            for b in b_tokens
        )
        for a in a_tokens
    )


def pick_option(label, options):
    """Choisit dans `options` celle qui correspond à `label`.
    Retourne (index, score) ou (None, 0). Les sigles (SAAS/SIAA, FI/FA...) ne
    sont jamais confondus : tous les mots doivent correspondre dans les 2 sens."""
    t = norm(label)
    if not options or not t:
        return None, 0.0
    normed = [norm(o) for o in options]
    for i, o in enumerate(normed):
        if o == t:
            return i, 1.0
    tt = t.split()
    pool = [
        i for i, o in enumerate(normed)
        if o.split() and tokens_match(tt, o.split()) and tokens_match(o.split(), tt)
    ]
    if not pool:
        return None, 0.0
    best = max(pool, key=lambda i: difflib.SequenceMatcher(None, normed[i], t).ratio())
    return best, difflib.SequenceMatcher(None, normed[best], t).ratio()


def to_date(day_label, week):
    """'lun. 23 novembre' -> '2026-11-23'. Semaines 35-53 : ACADEMIC_YEAR (sauf
    janvier de la semaine 53), semaines 1-34 : ACADEMIC_YEAR + 1."""
    m = re.search(r"(\d{1,2})\s+(\S+)", day_label)
    if not m:
        return ""
    mon = MONTHS.get(norm(m.group(2)))
    if not mon:
        return ""
    year = ACADEMIC_YEAR if (week >= 35 and mon >= 8) else ACADEMIC_YEAR + 1
    return f"{year}-{mon:02d}-{int(m.group(1)):02d}"


def parse_popup(text):
    """Cherche professeur(s) et effectif dans le texte d'une infobulle."""
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    profs = []
    for i, l in enumerate(lines):
        m = re.match(r"^(?:professeurs?|enseignants?|intervenants?|prof\.?)\s*:?\s*(.*)$", l, re.I)
        if m:
            if m.group(1):
                profs.append(m.group(1))
            elif i + 1 < len(lines):
                profs.append(lines[i + 1])
    for m in re.finditer(r"(?:professeurs?|enseignants?|intervenants?)\s*:\s*([^|;\n]+)", text, re.I):
        profs.append(m.group(1).strip())
    eff = ""
    m = (
        re.search(r"(?:effectif|nombre d.[ée]tudiants?)\D{0,15}(\d+)", text, re.I)
        or re.search(r"(\d+)\s*(?:[ée]tudiants?|[ée]l[èe]ves?|inscrits?|participants?)", text, re.I)
    )
    if m:
        eff = m.group(1)
    return " ; ".join(dict.fromkeys(profs)), eff
