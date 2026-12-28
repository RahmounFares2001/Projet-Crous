// Analyse, nettoyage et validation d'un fichier de ventes (CSV / Excel).
// Format attendu : uniquement 2 colonnes : `date` et `ventes_repas_1euro`.

export interface ColonneModele {
  cle: 'date' | 'ventes_repas_1euro'
  requis: boolean
  description: string
  exemple: string
}

export const COLONNES_MODELE: ColonneModele[] = [
  {
    cle: 'date',
    requis: true,
    description: 'Date du service au format AAAA-MM-JJ (ex. 2026-01-01) ou JJ/MM/AAAA',
    exemple: '2026-01-01',
  },
  {
    cle: 'ventes_repas_1euro',
    requis: true,
    description: 'Nombre de repas réellement vendus ce jour (entier ≥ 0)',
    exemple: '400',
  },
]

const ALIAS: Record<string, ColonneModele['cle']> = {
  date: 'date',
  jour: 'date',
  ventes_repas_1euro: 'ventes_repas_1euro',
  ventes_repas_1_euro: 'ventes_repas_1euro',
  ventes_repas: 'ventes_repas_1euro',
  ventes: 'ventes_repas_1euro',
  repas_servis: 'ventes_repas_1euro',
  repas_vendus: 'ventes_repas_1euro',
  repas: 'ventes_repas_1euro',
}

export const TAILLE_MAX_OCTETS = 5 * 1024 * 1024
export const LIGNES_MAX = 5000
const DATE_MIN = '2020-01-01'

export interface LigneVente {
  date: string
  repas: number
}

export interface ErreurLigne {
  ligne: number
  motif: string
}

export interface ResultatAnalyse {
  ok: boolean
  erreursFichier: string[]
  erreursLignes: ErreurLigne[]
  avertissements: string[]
  lignes: LigneVente[]
}

type Cellule = unknown

function normaliserEntete(valeur: Cellule): string {
  return String(valeur ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function estVide(valeur: Cellule): boolean {
  return valeur === null || valeur === undefined || String(valeur).trim() === ''
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function dateValide(annee: number, mois: number, jour: number): string | null {
  const d = new Date(Date.UTC(annee, mois - 1, jour))
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) {
    return null
  }
  return `${annee}-${pad(mois)}-${pad(jour)}`
}

function parserDate(valeur: Cellule): string | null {
  if (valeur instanceof Date) {
    if (Number.isNaN(valeur.getTime())) return null
    const d = new Date(valeur.getTime() + 12 * 3600 * 1000)
    return dateValide(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
  }
  if (typeof valeur === 'number') {
    if (valeur < 20000 || valeur > 80000) return null
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(valeur) * 86400000)
    return dateValide(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
  }
  const texte = String(valeur ?? '').trim()
  let m = texte.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/)
  if (m) return dateValide(Number(m[1]), Number(m[2]), Number(m[3]))
  m = texte.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (m) return dateValide(Number(m[3]), Number(m[2]), Number(m[1]))
  return null
}

function parserEntier(valeur: Cellule): number | null {
  if (typeof valeur === 'number') {
    return Number.isInteger(valeur) && valeur >= 0 ? valeur : null
  }
  const texte = String(valeur ?? '')
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace(',', '.')
  if (!/^\d+(\.0+)?$/.test(texte)) return null
  return Math.round(Number(texte))
}

function aujourdhuiIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Analyse un tableau de cellules (1re ligne non vide = en-têtes). */
export function analyserTableau(lignesBrutes: Cellule[][]): ResultatAnalyse {
  const resultat: ResultatAnalyse = {
    ok: false,
    erreursFichier: [],
    erreursLignes: [],
    avertissements: [],
    lignes: [],
  }

  const lignesNonVides: { numero: number; cellules: Cellule[] }[] = []
  let lignesVidesIgnorees = 0
  lignesBrutes.forEach((cellules, i) => {
    if (cellules.every(estVide)) {
      if (lignesNonVides.length > 0) lignesVidesIgnorees++
      return
    }
    lignesNonVides.push({ numero: i + 1, cellules })
  })

  if (lignesNonVides.length === 0) {
    resultat.erreursFichier.push('Le fichier est vide.')
    return resultat
  }

  const entetes = lignesNonVides[0].cellules.map(normaliserEntete)
  const indexParCle = new Map<ColonneModele['cle'], number>()
  const colonnesIgnorees: string[] = []
  const doublons: string[] = []

  entetes.forEach((e, idx) => {
    if (!e) return
    const cle = ALIAS[e]
    if (!cle) {
      colonnesIgnorees.push(String(lignesNonVides[0].cellules[idx]).trim())
      return
    }
    if (indexParCle.has(cle)) doublons.push(cle)
    else indexParCle.set(cle, idx)
  })

  const manquantes = COLONNES_MODELE.filter((c) => c.requis && !indexParCle.has(c.cle)).map(
    (c) => c.cle,
  )
  if (manquantes.length > 0) {
    resultat.erreursFichier.push(
      `Colonne${manquantes.length > 1 ? 's' : ''} obligatoire${manquantes.length > 1 ? 's' : ''} manquante${manquantes.length > 1 ? 's' : ''} : ${manquantes.join(', ')}. Colonnes attendues : date, ventes_repas_1euro.`,
    )
  }
  if (doublons.length > 0) {
    resultat.erreursFichier.push(
      `Colonne(s) en double : ${Array.from(new Set(doublons)).join(', ')}.`,
    )
  }

  const donnees = lignesNonVides.slice(1)
  if (donnees.length === 0 && manquantes.length === 0) {
    resultat.erreursFichier.push('Le fichier ne contient que les en-têtes : aucune ligne de données.')
  }
  if (donnees.length > LIGNES_MAX) {
    resultat.erreursFichier.push(`Trop de lignes (${donnees.length}). Maximum : ${LIGNES_MAX}.`)
  }
  if (resultat.erreursFichier.length > 0) return resultat

  const col = (cle: ColonneModele['cle']) => indexParCle.get(cle)
  const parDate = new Map<string, LigneVente>()
  const aujourdhui = aujourdhuiIso()
  let nbDoublons = 0
  let nbWeekEnds = 0
  let nbExemplesIgnores = 0

  for (const { numero, cellules } of donnees) {
    // Ignore automatiquement la ligne d'exemple fournie dans le modèle si l'utilisateur l'a laissée
    const contientMarqueurExemple = cellules.some((c) =>
      String(c ?? '').toLowerCase().includes('exemple (à remplacer') ||
      String(c ?? '').toLowerCase().includes('exemple a remplacer'),
    )
    if (contientMarqueurExemple) {
      nbExemplesIgnores++
      continue
    }

    const lire = (cle: ColonneModele['cle']) => {
      const idx = col(cle)
      return idx === undefined ? undefined : cellules[idx]
    }
    const motifs: string[] = []

    const date = parserDate(lire('date'))
    if (estVide(lire('date'))) motifs.push('date manquante')
    else if (!date) {
      motifs.push(
        `date invalide « ${String(lire('date'))} » (attendu AAAA-MM-JJ ou JJ/MM/AAAA, ex. 2026-01-01)`,
      )
    } else if (date > aujourdhui) {
      motifs.push(`date dans le futur (${date}) : seules les ventes passées sont acceptées`)
    } else if (date < DATE_MIN) {
      motifs.push(`date trop ancienne (${date})`)
    }

    const repas = parserEntier(lire('ventes_repas_1euro'))
    if (estVide(lire('ventes_repas_1euro'))) motifs.push('ventes_repas_1euro manquant')
    else if (repas === null) {
      motifs.push(
        `ventes_repas_1euro invalide « ${String(lire('ventes_repas_1euro'))} » (entier ≥ 0 attendu)`,
      )
    }

    if (motifs.length > 0 || !date || repas === null) {
      resultat.erreursLignes.push({ ligne: numero, motif: motifs.join(' ; ') })
      continue
    }

    if (parDate.has(date)) nbDoublons++
    const jourSemaine = new Date(`${date}T12:00:00Z`).getUTCDay()
    if (jourSemaine === 0 || jourSemaine === 6) nbWeekEnds++
    parDate.set(date, { date, repas })
  }

  resultat.lignes = Array.from(parDate.values()).sort((a, b) => a.date.localeCompare(b.date))

  if (nbExemplesIgnores > 0) {
    resultat.avertissements.push(
      `${nbExemplesIgnores} ligne(s) d’exemple du modèle ignorée(s).`,
    )
  }
  if (lignesVidesIgnorees > 0) {
    resultat.avertissements.push(`${lignesVidesIgnorees} ligne(s) vide(s) ignorée(s).`)
  }
  if (nbDoublons > 0) {
    resultat.avertissements.push(
      `${nbDoublons} doublon(s) de date fusionné(s) (la dernière ligne est conservée).`,
    )
  }
  if (colonnesIgnorees.length > 0) {
    resultat.avertissements.push(
      `Colonne(s) supplémentaire(s) ignorée(s) : ${colonnesIgnorees.join(', ')}.`,
    )
  }
  if (nbWeekEnds > 0) {
    resultat.avertissements.push(
      `${nbWeekEnds} ligne(s) un week-end : conservées mais ignorées lors de l’entraînement.`,
    )
  }

  if (resultat.lignes.length === 0 && resultat.erreursLignes.length === 0 && nbExemplesIgnores > 0) {
    resultat.erreursFichier.push(
      'Le fichier ne contient que la ligne d’exemple du modèle : remplacez-la par vos vraies ventes.',
    )
  }

  resultat.ok = resultat.erreursLignes.length === 0 && resultat.lignes.length > 0
  return resultat
}

/** Parse un CSV (séparateur , ; ou tabulation détecté automatiquement). */
export function parserCsv(texte: string): string[][] {
  const contenu = texte.replace(/^\ufeff/, '')
  const premiereLigne = contenu.split(/\r?\n/, 1)[0] ?? ''
  const compte = (c: string) => premiereLigne.split(c).length - 1
  const separateur = [';', ',', '\t'].reduce(
    (best, c) => (compte(c) > compte(best) ? c : best),
    ';',
  )

  const lignes: string[][] = []
  let ligne: string[] = []
  let champ = ''
  let guillemets = false

  for (let i = 0; i < contenu.length; i++) {
    const c = contenu[i]
    if (guillemets) {
      if (c === '"' && contenu[i + 1] === '"') {
        champ += '"'
        i++
      } else if (c === '"') {
        guillemets = false
      } else {
        champ += c
      }
    } else if (c === '"') {
      guillemets = true
    } else if (c === separateur) {
      ligne.push(champ)
      champ = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && contenu[i + 1] === '\n') i++
      ligne.push(champ)
      lignes.push(ligne)
      ligne = []
      champ = ''
    } else {
      champ += c
    }
  }
  if (champ !== '' || ligne.length > 0) {
    ligne.push(champ)
    lignes.push(ligne)
  }
  return lignes
}

export const ENTETES_MODELE = COLONNES_MODELE.map((c) => c.cle)

export const EXEMPLE_LIGNE_MODELE = {
  date: '2026-01-01',
  ventes_repas_1euro: 400,
  note: 'EXEMPLE (à remplacer ou supprimer) : date au format AAAA-MM-JJ (ex. 2026-01-01) et nombre entier de repas vendus',
}

export function contenuModeleCsv(): string {
  // BOM + séparateur « ; » + 1re ligne d'exemple avec explication brève
  return `\ufeff${ENTETES_MODELE.join(';')}\r\n${EXEMPLE_LIGNE_MODELE.date};${EXEMPLE_LIGNE_MODELE.ventes_repas_1euro};"${EXEMPLE_LIGNE_MODELE.note}"\r\n`
}
