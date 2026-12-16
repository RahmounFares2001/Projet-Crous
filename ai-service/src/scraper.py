"""Playwright page helpers, DOM grid parsing, and formation scraping."""

import re

import pandas as pd
from playwright.async_api import TimeoutError as PWTimeout

from .config import (
    CODE_RE,
    HOVER_ALL,
    MAX_HOVERS,
    ROOM_RE,
    SNAP_MIN,
    TEST_MODE,
    TYPE_RE,
    URL,
    WEEKS,
)
from .utils import parse_popup, pick_option, to_date

# PRONOTE garde un voile "BloquerInterface" qui intercepte les clics : on le
# rend transparent aux clics.
VEIL_CSS = ".BloquerInterface{pointer-events:none !important;}"
INIT_JS = (
    "(()=>{const add=()=>{const s=document.createElement('style');"
    "s.textContent='" + VEIL_CSS + "';(document.head||document.documentElement).appendChild(s);};"
    "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);"
    "else add();})();"
)

JS_POPUP = r"""
() => {
  const vw = innerWidth, vh = innerHeight;
  let best = '';
  for (const e of document.querySelectorAll('body *')) {
    const cls = (e.className && e.className.toString()) || '';
    const role = e.getAttribute('role') || '';
    if (!/hint|tooltip|bulle|infobulle|popup/i.test(cls) && role !== 'tooltip') continue;
    const r = e.getBoundingClientRect();
    if (r.width < 40 || r.height < 20 || r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || s.display === 'none' || s.opacity === '0') continue;
    const t = (e.innerText || '').trim();
    if (/format iCal/i.test(t)) continue;
    if (t.length > best.length) best = t;
  }
  return best;
}
"""

JS_EXTRACT = r"""
() => {
  const rect = e => e.getBoundingClientRect();
  const els = [...document.querySelectorAll('body *')]
      .filter(e => { const r = rect(e); return r.width > 0 && r.height > 0; });
  const txt = e => (e.innerText || '').trim();
  const dayRe = /^(lun|mar|mer|jeu|ven|sam|dim)\.?\s+\d{1,2}\s+\S+$/i;
  const hourRe = /^\d{2}h\d{2}$/;
  const days = {}, hours = {};
  for (const e of els) {
    const t = txt(e);
    if (t.length > 40) continue;
    const r = rect(e);
    if (dayRe.test(t)) {
      const a = r.width * r.height;
      if (!days[t] || a > days[t].a) days[t] = {label: t, x0: r.left, x1: r.right, a};
    } else if (hourRe.test(t)) {
      hours[t] = {label: t, y: (r.top + r.bottom) / 2};
    }
  }
  const dl = Object.values(days), hl = Object.values(hours);
  if (!dl.length || !hl.length) return {days: dl, hours: hl, cards: []};
  const colW = Math.max(...dl.map(d => d.x1 - d.x0));
  const minX = Math.min(...dl.map(d => d.x0)), maxX = Math.max(...dl.map(d => d.x1));
  const minY = Math.min(...hl.map(h => h.y)) - 5;
  const meta = e => {
    const out = [];
    const walk = n => { for (const a of (n.attributes || [])) {
      if (['class', 'style', 'id'].includes(a.name) || !a.value || a.value.length < 2) continue;
      out.push(a.name + '=' + a.value); } };
    walk(e); e.querySelectorAll('*').forEach(walk);
    return out.join(' ; ').slice(0, 800);
  };
  const cards = [];
  for (const e of els) {
    const r = rect(e);
    if (r.left < minX - 2 || r.right > maxX + 2 || r.top < minY) continue;
    if (r.width < 40 || r.width > colW * 1.02 || r.height < 12) continue;
    const t = txt(e);
    if (!t.includes('\n') || dayRe.test(t)) continue;
    cards.push({text: t, meta: meta(e), x0: r.left, y0: r.top, x1: r.right, y1: r.bottom});
  }
  return {days: dl, hours: hl, cards};
}
"""

JS_BODY_LINES = "() => document.body.innerText.split('\\n').map(l => l.trim()).filter(Boolean)"


async def neutralize_veil(page):
    try:
        await page.add_style_tag(content=VEIL_CSS)
    except Exception:
        pass


async def wait_ready(page):
    try:
        await page.locator("text=Promotions >> visible=true").first.wait_for(timeout=30_000)
    except PWTimeout:
        await page.wait_for_selector("text=Promotions", state="attached", timeout=30_000)
    await neutralize_veil(page)
    try:
        btn = page.get_by_role("button", name="Fermer").first
        if await btn.is_visible():
            await btn.click(timeout=2000)
    except Exception:
        pass
    await page.wait_for_timeout(2500)


async def select_promotion(page, label):
    """Tape une recherche, lit la liste, choisit la meilleure correspondance."""
    await neutralize_veil(page)
    box = page.locator('input[role="combobox"][aria-label*="promotion" i]').first
    try:
        await box.wait_for(state="visible", timeout=20_000)
    except PWTimeout:
        box = page.locator('input[role="combobox"]:visible').first

    seen = []
    for query in dict.fromkeys([label.split(" - ")[0], label, label.split()[0]]):
        try:
            await box.click(timeout=5000)
        except Exception:
            await box.focus()
        await page.keyboard.press("Control+A")
        await page.keyboard.type(query, delay=30)
        await page.wait_for_timeout(1300)
        opts = page.locator('[role="option"]:visible')
        texts = [" ".join(t.split()) for t in await opts.all_inner_texts()]
        seen = texts or seen
        idx, score = pick_option(label, texts)
        if idx is not None:
            try:
                await opts.nth(idx).click(timeout=4000)
            except Exception:
                await opts.nth(idx).click(force=True, timeout=3000)
            await page.wait_for_timeout(2500)
            await neutralize_veil(page)
            return texts[idx]
    raise RuntimeError(f"promotion introuvable. Options vues : {seen[:15]}")


async def week_bar_y(page):
    ys = []
    for w in (36, 40, 44, 48, 50):
        loc = page.get_by_text(str(w), exact=True)
        for i in range(await loc.count()):
            box = await loc.nth(i).bounding_box()
            if box and box["y"] < 500:
                ys.append(box["y"])
    ys.sort()
    return ys[len(ys) // 2] if ys else None


async def click_week(page, w, bar_y):
    loc = page.get_by_text(str(w), exact=True)
    cands = []
    for i in range(await loc.count()):
        box = await loc.nth(i).bounding_box()
        if not box or box["height"] > 40 or box["width"] > 60 or box["y"] > 500:
            continue
        off = abs(box["y"] - bar_y) if bar_y is not None else box["y"]
        cands.append((off > 8, box["x"], i))
    if not cands:
        return False
    cands.sort()
    el = loc.nth(cands[0][2])
    await neutralize_veil(page)
    await el.scroll_into_view_if_needed()
    try:
        await el.click(timeout=3000)
    except Exception:
        try:
            await el.click(force=True, timeout=2000)
        except Exception:
            await el.evaluate("e => e.click()")
    return True


async def read_headers(page):
    d = await page.evaluate(JS_EXTRACT)
    return sorted(x["label"] for x in d["days"])


async def read_popup(page, cx, cy, shot=None):
    """Survole une case : le texte qui APPARAÎT dans la page = l'infobulle."""
    await page.mouse.move(5, 5)
    await page.wait_for_timeout(300)
    before = set(await page.evaluate(JS_BODY_LINES))
    await page.mouse.move(cx, cy)
    await page.wait_for_timeout(150)
    await page.mouse.move(cx + 2, cy + 2)
    popup = ""
    for _ in range(8):                                   # jusqu'à ~2 s
        await page.wait_for_timeout(250)
        new = [l for l in await page.evaluate(JS_BODY_LINES) if l not in before]
        if new:
            await page.wait_for_timeout(300)             # laisse l'infobulle se compléter
            new = [l for l in await page.evaluate(JS_BODY_LINES) if l not in before]
            popup = "\n".join(dict.fromkeys(new))
            break
    if not popup:
        popup = await page.evaluate(JS_POPUP)            # repli : par nom de classe
    if shot:
        await page.screenshot(path=shot)
    return popup


def clean_lines(text):
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    while lines and re.fullmatch(r"\d{1,2}", lines[0]):
        lines.pop(0)
    while lines and re.fullmatch(r"\d{1,2}", lines[-1]):
        lines.pop()
    return lines


def hhmm(v):
    m = int(round(v * 60 / SNAP_MIN) * SNAP_MIN)
    return f"{m // 60:02d}h{m % 60:02d}"


def parse_grid(data, week):
    """Résultat JS -> liste de cours (jour/heure déduits de la position)."""
    days, hours, cards = data["days"], data["hours"], data["cards"]
    if not days or not hours:
        return []
    hours = sorted(hours, key=lambda h: h["y"])
    h0 = int(hours[0]["label"][:2])
    h1 = int(hours[-1]["label"][:2])
    y0 = hours[0]["y"]
    pitch = (hours[-1]["y"] - y0) / max(h1 - h0, 1)         # pixels par heure
    to_time = lambda y: h0 + (y - y0) / pitch
    days = sorted(days, key=lambda d: d["x0"])

    cands = []                                              # 1) pas les colonnes entières
    for c in cards:
        if (c["y1"] - c["y0"]) > 5.5 * pitch:
            continue
        lines = clean_lines(c["text"])
        if len(lines) < 2:
            continue
        if to_time(c["y0"]) >= h1:                         # bandeau bas de grille
            continue
        c["lines"], c["clean"] = lines, "\n".join(lines)
        cx = (c["x0"] + c["x1"]) / 2
        c["day"] = next((d["label"] for d in days if d["x0"] <= cx <= d["x1"]), None)
        if c["day"]:
            cands.append(c)

    def inside(a, b, tol=3):
        return (
            a["x0"] >= b["x0"] - tol
            and a["x1"] <= b["x1"] + tol
            and a["y0"] >= b["y0"] - tol
            and a["y1"] <= b["y1"] + tol
        )

    keep = []                                               # 2) pas les fragments imbriqués
    for a in cands:
        if any(
            b is not a
            and a["day"] == b["day"]
            and inside(a, b)
            and a["clean"] in b["clean"]
            and len(b["clean"]) > len(a["clean"])
            for b in cands
        ):
            continue
        keep.append(a)

    seen, rows = set(), []                                  # 3) dédoublonnage
    for c in sorted(keep, key=lambda c: -(c["x1"] - c["x0"]) * (c["y1"] - c["y0"])):
        start, end = hhmm(to_time(c["y0"])), hhmm(to_time(c["y1"]))
        key = (c["day"], start, c["clean"])
        if key in seen:
            continue
        seen.add(key)
        lines = c["lines"]
        typ = lines[0] if TYPE_RE.match(lines[0]) else ""
        rows.append({
            "Semaine": week,
            "Date": to_date(c["day"], week),
            "Jour": c["day"],
            "Heure": f"{start}-{end}",
            "Matière": lines[1] if typ else lines[0],
            "Type": typ,
            "Salle": " / ".join(l for l in lines if ROOM_RE.match(l)),
            "Code": next((l for l in lines if CODE_RE.match(l)), ""),
            "Détail": " | ".join(lines),
            "Meta": c.get("meta", ""),
            "_cx": (c["x0"] + c["x1"]) / 2,
            "_cy": (c["y0"] + c["y1"]) / 2,
        })
    return rows


async def scrape_formation(browser, label):
    ctx = await browser.new_context(viewport={"width": 1920, "height": 1200}, locale="fr-FR")
    ctx.set_default_timeout(15_000)
    await ctx.add_init_script(INIT_JS)
    page = await ctx.new_page()
    rows, cache, hovers, ok_weeks, tried = [], {}, 0, 0, 0
    try:
        await page.goto(URL, wait_until="domcontentloaded", timeout=60_000)
        await wait_ready(page)
        chosen = await select_promotion(page, label)
        print(f"[{label}] -> choisi dans PRONOTE : '{chosen}'")
        bar_y = await week_bar_y(page)

        for w in WEEKS:
            before = await read_headers(page)
            try:
                ok = await click_week(page, w, bar_y)
            except Exception:
                ok = False
            if not ok:
                tried += 1
                if ok_weeks == 0 and tried >= 3:
                    raise RuntimeError("barre des semaines non cliquable")
                continue
            for _ in range(20):                         # attend le changement (~6 s max)
                await page.wait_for_timeout(300)
                hdr = await read_headers(page)
                if hdr and hdr != before:
                    break
            await page.wait_for_timeout(900)

            wrows = parse_grid(await page.evaluate(JS_EXTRACT), w)
            for r in wrows:                              # professeur / effectif via infobulle
                key = (r["Matière"], r["Type"], r["Code"])
                if HOVER_ALL:
                    key += (r["Date"], r["Heure"], r["Salle"])
                can_hover = hovers < MAX_HOVERS and not (hovers >= 10 and not cache)
                if (
                    key not in cache
                    and can_hover
                    and not r["Matière"].lower().startswith("matière à préciser")
                ):
                    hovers += 1
                    shot = f"debug_hover_{label[:8].replace(' ', '_')}.png" if hovers == 1 else None
                    try:
                        popup = await read_popup(page, r["_cx"], r["_cy"], shot)
                    except Exception:
                        popup = ""
                    if popup:
                        cache[key] = popup.replace("\n", " | ")
                        if len(cache) <= 2:
                            print(
                                f"  [{label}] infobulle d'exemple ({r['Matière']}) :\n    "
                                + popup.replace("\n", "\n    ")
                            )
                    elif hovers == 10 and not cache:
                        print(
                            f"  [{label}] AUCUNE infobulle détectée après 10 survols "
                            "(voir debug_hover_*.png)"
                        )
                r["Popup"] = cache.get(key, "")
                r["Professeur"], r["Effectif"] = parse_popup(    # infobulle + texte + attributs
                    r["Popup"].replace(" | ", "\n")
                    + "\n"
                    + r["Détail"].replace(" | ", "\n")
                    + "\n"
                    + r["Meta"].replace(" ; ", "\n")
                )
            for r in wrows:
                r.pop("_cx", None)
                r.pop("_cy", None)
                r["Formation"], r["Promotion_PRONOTE"] = label, chosen
                r["Niveau"] = label.split()[0]
            rows += wrows
            ok_weeks += 1
            if TEST_MODE:
                print(f"  S{w}: {len(wrows)} cours")
        n_p = sum(1 for r in rows if r.get("Professeur"))
        n_e = sum(1 for r in rows if r.get("Effectif"))
        print(
            f"[{label}] terminé : {len(rows)} cours, {ok_weeks}/{len(WEEKS)} semaines, "
            f"{len(cache)} infobulles lues, {n_p} lignes avec prof, {n_e} avec effectif"
        )
    finally:
        await ctx.close()
    return pd.DataFrame(rows)
