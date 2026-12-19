import type { PrevisionJourComplet } from '../types/crous'
import {
  ajouterJours,
  aujourdhui,
  depuisIso,
  majuscule,
  nomDuJour,
} from '../utils/dates'

/**
 * Tuple compact issu de LightGBM + PRONOTE :
 * [date, nbCours, effectifPronote, effectifEstime, repasPredits,
 *  holiday, univVac, weekend, ramadan, m2Stage, m1Stage, l2Stage]
 */
type LigneRaw = [
  string,
  number,
  number,
  number,
  number,
  0 | 1,
  0 | 1,
  0 | 1,
  0 | 1,
  0 | 1,
  0 | 1,
  0 | 1,
]

const JOURS_COURS_RAW: LigneRaw[] = [
  ['2026-12-01', 56, 2014, 792, 795, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-02', 33, 808, 407, 402, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-03', 49, 1926, 719, 733, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-04', 44, 849, 507, 522, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-07', 58, 1512, 731, 794, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-08', 54, 1652, 719, 760, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-09', 46, 1225, 583, 535, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-10', 37, 1210, 505, 514, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-11', 40, 1140, 519, 527, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-14', 67, 2852, 1018, 1039, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-15', 52, 1571, 689, 745, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-16', 37, 1338, 525, 513, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-17', 40, 1366, 555, 536, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-18', 28, 726, 352, 303, 0, 0, 0, 0, 0, 0, 0],
  ['2026-12-19', 3, 42, 32, 45, 0, 1, 1, 0, 0, 0, 0],
  ['2027-01-04', 55, 1548, 711, 786, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-05', 57, 1487, 718, 759, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-06', 44, 1351, 586, 536, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-07', 41, 1380, 565, 540, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-08', 46, 2164, 731, 756, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-09', 6, 132, 72, 76, 0, 0, 1, 0, 0, 0, 0],
  ['2027-01-11', 28, 1050, 403, 352, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-12', 31, 970, 416, 395, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-13', 23, 855, 330, 281, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-14', 24, 931, 350, 295, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-15', 33, 1841, 570, 549, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-18', 34, 1226, 482, 514, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-19', 29, 1110, 421, 399, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-20', 26, 980, 375, 312, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-21', 33, 1759, 557, 537, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-22', 30, 1794, 537, 535, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-25', 22, 569, 276, 272, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-26', 22, 1136, 366, 293, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-27', 7, 375, 118, 134, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-28', 18, 580, 244, 215, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-29', 13, 579, 201, 189, 0, 0, 0, 0, 0, 0, 0],
  ['2027-01-30', 3, 51, 34, 47, 0, 0, 1, 0, 0, 0, 0],
  ['2027-02-01', 12, 308, 150, 193, 0, 0, 0, 0, 1, 0, 0],
  ['2027-02-02', 15, 406, 191, 172, 0, 0, 0, 0, 1, 0, 0],
  ['2027-02-03', 11, 427, 161, 164, 0, 0, 0, 0, 1, 0, 0],
  ['2027-02-04', 12, 411, 167, 157, 0, 0, 0, 0, 1, 0, 0],
  ['2027-02-05', 8, 417, 134, 139, 0, 0, 0, 0, 1, 0, 0],
  ['2027-02-08', 21, 729, 293, 283, 0, 1, 0, 1, 1, 0, 0],
  ['2027-02-09', 24, 802, 330, 268, 0, 1, 0, 1, 1, 0, 0],
  ['2027-02-10', 11, 529, 177, 175, 0, 1, 0, 1, 1, 0, 0],
  ['2027-02-11', 20, 647, 272, 236, 0, 1, 0, 1, 1, 0, 0],
  ['2027-02-12', 8, 269, 110, 121, 0, 1, 0, 1, 1, 0, 0],
  ['2027-02-22', 16, 562, 224, 240, 0, 0, 0, 1, 1, 0, 0],
  ['2027-02-23', 22, 763, 307, 252, 0, 0, 0, 1, 1, 0, 0],
  ['2027-02-24', 10, 513, 166, 167, 0, 0, 0, 1, 1, 0, 0],
  ['2027-02-25', 15, 539, 212, 191, 0, 0, 0, 1, 1, 0, 0],
  ['2027-02-26', 11, 399, 156, 156, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-01', 19, 495, 239, 249, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-02', 14, 397, 181, 165, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-03', 6, 259, 92, 116, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-04', 10, 223, 120, 122, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-05', 15, 451, 198, 187, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-08', 14, 349, 174, 208, 0, 0, 0, 1, 1, 0, 0],
  ['2027-03-09', 18, 462, 226, 196, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-10', 6, 148, 74, 103, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-11', 7, 128, 80, 92, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-12', 13, 266, 152, 153, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-15', 9, 249, 116, 171, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-16', 8, 184, 97, 107, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-17', 1, 94, 23, 68, 0, 0, 0, 0, 1, 0, 0],
  ['2027-03-18', 4, 60, 43, 64, 0, 0, 0, 0, 1, 0, 1],
  ['2027-03-19', 7, 148, 83, 101, 0, 0, 0, 0, 1, 0, 1],
  ['2027-03-22', 9, 159, 101, 162, 0, 0, 0, 0, 1, 0, 1],
  ['2027-03-23', 12, 232, 138, 135, 0, 0, 0, 0, 1, 0, 1],
  ['2027-03-24', 2, 12, 12, 60, 0, 0, 0, 0, 1, 0, 1],
  ['2027-03-25', 4, 130, 54, 72, 0, 0, 0, 0, 1, 0, 1],
  ['2027-03-26', 2, 38, 23, 56, 0, 0, 0, 0, 1, 0, 1],
  ['2027-04-01', 2, 20, 20, 47, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-02', 4, 86, 48, 74, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-19', 8, 112, 86, 153, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-20', 6, 82, 64, 84, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-22', 2, 96, 32, 56, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-23', 4, 90, 48, 74, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-26', 6, 82, 64, 139, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-27', 7, 97, 75, 91, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-28', 2, 12, 12, 60, 0, 0, 0, 0, 1, 1, 1],
  ['2027-04-30', 4, 144, 57, 81, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-03', 16, 1272, 336, 310, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-04', 13, 867, 247, 211, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-10', 7, 131, 80, 149, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-11', 4, 52, 42, 68, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-13', 1, 15, 11, 40, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-14', 6, 122, 70, 91, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-24', 6, 82, 64, 139, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-25', 4, 52, 42, 68, 0, 0, 0, 0, 1, 1, 1],
  ['2027-05-31', 1, 15, 11, 105, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-01', 2, 28, 21, 54, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-03', 4, 36, 36, 59, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-04', 3, 27, 27, 59, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-07', 1, 15, 11, 105, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-08', 2, 28, 21, 54, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-11', 1, 9, 9, 45, 0, 0, 0, 0, 1, 1, 1],
  ['2027-06-19', 2, 104, 33, 46, 0, 0, 1, 0, 1, 1, 1],
  ['2027-06-26', 2, 104, 33, 46, 0, 0, 1, 0, 1, 1, 1],
  ['2027-07-17', 3, 108, 42, 53, 0, 1, 1, 0, 1, 1, 1],
  ['2027-07-24', 5, 247, 81, 82, 0, 1, 1, 0, 1, 1, 1],
]

const JOURS_FERIES = new Set([
  '2026-12-25',
  '2027-01-01',
  '2027-03-29',
  '2027-05-01',
  '2027-05-06',
  '2027-05-08',
  '2027-05-17',
  '2027-07-14',
])

const VACANCES_ZONE_C: [string, string][] = [
  ['2026-12-19', '2027-01-03'],
  ['2027-02-06', '2027-02-21'],
  ['2027-04-03', '2027-04-18'],
  ['2027-05-07', '2027-05-07'],
  ['2027-07-03', '2027-08-31'],
]

const HORIZON_MAX_JOURS = 180
const BASE_SEMAINE_DEMO = [0, 795, 760, 535, 560, 520, 0]

function bruitDeterministe(iso: string): number {
  let hash = 2166136261
  for (const c of iso) {
    hash ^= c.charCodeAt(0)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  return (hash % 201) / 100 - 1
}

function construirePrevisionsDepuisAujourdhui(
  dateDebut: string,
  nbJours = HORIZON_MAX_JOURS,
): PrevisionJourComplet[] {
  const carteCours = new Map<string, LigneRaw>()
  for (const row of JOURS_COURS_RAW) {
    carteCours.set(row[0], row)
  }

  const finPronoteConnue = '2027-07-24'
  const liste: PrevisionJourComplet[] = []

  for (let i = 0; i < nbJours; i++) {
    const date = ajouterJours(dateDebut, i)
    const raw = carteCours.get(date)
    if (raw) {
      liste.push({
        date: raw[0],
        jour: majuscule(nomDuJour(raw[0])),
        nbCours: raw[1],
        effectifPronote: raw[2],
        effectifEstime: raw[3],
        repasPredits: raw[4],
        estOuvert: true,
        isHoliday: raw[5] === 1,
        isUniversityVacation: raw[6] === 1,
        isWeekend: raw[7] === 1,
        isRamadan: raw[8] === 1,
        isM2Internship: raw[9] === 1,
        isM1Internship: raw[10] === 1,
        isL2Internship: raw[11] === 1,
      })
      continue
    }

    const jsDay = depuisIso(date).getDay()
    const isWeekend = jsDay === 0 || jsDay === 6
    const isHoliday = JOURS_FERIES.has(date)
    const isUniversityVacation = VACANCES_ZONE_C.some(
      ([d0, d1]) => date >= d0 && date <= d1,
    )
    const isRamadan = date >= '2027-02-08' && date <= '2027-03-08'
    const month = Number(date.slice(5, 7))
    const isM2Internship = date <= finPronoteConnue ? date >= '2027-02-01' : month >= 2 && month <= 8
    const isM1Internship = date <= finPronoteConnue ? date >= '2027-04-01' : month >= 4 && month <= 8
    const isL2Internship = date <= finPronoteConnue ? date >= '2027-03-18' : month >= 5 && month <= 8

    // Jusqu'au 24 juillet 2027 : si la date n'a aucun cours dans PRONOTE, le service est fermé (0).
    // Au-delà (dates futures les années suivantes) : projection démo cohérente pour garder l'UI active.
    if (date <= finPronoteConnue || isWeekend || isHoliday || isUniversityVacation) {
      liste.push({
        date,
        jour: majuscule(nomDuJour(date)),
        nbCours: 0,
        effectifPronote: 0,
        effectifEstime: 0,
        repasPredits: 0,
        estOuvert: false,
        isHoliday,
        isUniversityVacation,
        isWeekend,
        isRamadan,
        isM2Internship,
        isM1Internship,
        isL2Internship,
      })
      continue
    }

    const base = BASE_SEMAINE_DEMO[jsDay] ?? 550
    const repas = Math.max(120, Math.round(base + bruitDeterministe(date) * 140))
    const effectif = Math.max(100, Math.round(repas * 0.96))
    const nbCours = Math.max(12, Math.round(effectif / 13))

    liste.push({
      date,
      jour: majuscule(nomDuJour(date)),
      nbCours,
      effectifPronote: effectif * 2,
      effectifEstime: effectif,
      repasPredits: repas,
      estOuvert: true,
      isHoliday,
      isUniversityVacation,
      isWeekend,
      isRamadan,
      isM2Internship,
      isM1Internship,
      isL2Internship,
    })
  }

  return liste
}

export const DATE_MIN_PREVISION = aujourdhui()
export const DATE_MAX_PREVISION = ajouterJours(DATE_MIN_PREVISION, HORIZON_MAX_JOURS - 1)
export const PREVISIONS_DEMO: PrevisionJourComplet[] =
  construirePrevisionsDepuisAujourdhui(DATE_MIN_PREVISION, HORIZON_MAX_JOURS)
export const MAE_MODELE_DEMO = 62
