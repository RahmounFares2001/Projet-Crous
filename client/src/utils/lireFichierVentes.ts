import { readSheet } from 'read-excel-file/universal-single-thread'
import writeXlsxFile from 'write-excel-file/universal-single-thread'
import {
  analyserTableau,
  contenuModeleCsv,
  ENTETES_MODELE,
  EXEMPLE_LIGNE_MODELE,
  parserCsv,
  TAILLE_MAX_OCTETS,
  type ResultatAnalyse,
} from './importVentes'

function refus(motif: string): ResultatAnalyse {
  return { ok: false, erreursFichier: [motif], erreursLignes: [], avertissements: [], lignes: [] }
}

function decoderTexte(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}

/** Lit un fichier .csv ou .xlsx puis le valide/nettoie. Ne lance jamais d'erreur. */
export async function analyserFichier(fichier: File): Promise<ResultatAnalyse> {
  const nom = fichier.name.toLowerCase()

  if (fichier.size === 0) return refus('Le fichier est vide.')
  if (fichier.size > TAILLE_MAX_OCTETS) {
    return refus(
      `Fichier trop volumineux (${(fichier.size / 1024 / 1024).toFixed(1)} Mo). Maximum : 5 Mo.`,
    )
  }
  if (nom.endsWith('.xls')) {
    return refus('Format .xls (ancien Excel) non supporté. Enregistrez le fichier en .xlsx ou .csv.')
  }
  if (!nom.endsWith('.csv') && !nom.endsWith('.xlsx')) {
    return refus('Format non supporté. Utilisez un fichier .xlsx (Excel) ou .csv.')
  }

  try {
    const buffer = await fichier.arrayBuffer()
    const tableau = nom.endsWith('.csv')
      ? parserCsv(decoderTexte(buffer))
      : ((await readSheet(buffer)) as unknown[][])
    return analyserTableau(tableau)
  } catch {
    return refus(
      'Impossible de lire le fichier : il est peut-être corrompu ou protégé par mot de passe.',
    )
  }
}

function declencherTelechargement(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  URL.revokeObjectURL(url)
}

export function telechargerModeleCsv() {
  declencherTelechargement(
    new Blob([contenuModeleCsv()], { type: 'text/csv;charset=utf-8' }),
    'modele_ventes_crous.csv',
  )
}

export async function telechargerModeleXlsx() {
  const entetes = ENTETES_MODELE.map((value) => ({ value, fontWeight: 'bold' as const }))
  const exemple = [
    { value: EXEMPLE_LIGNE_MODELE.date },
    { value: EXEMPLE_LIGNE_MODELE.ventes_repas_1euro },
    { value: `← ${EXEMPLE_LIGNE_MODELE.note}`, color: '#6b7280' },
  ]
  const blob = await writeXlsxFile([entetes, exemple], {
    columns: [{ width: 16 }, { width: 22 }, { width: 78 }],
  }).toBlob()
  declencherTelechargement(blob, 'modele_ventes_crous.xlsx')
}
