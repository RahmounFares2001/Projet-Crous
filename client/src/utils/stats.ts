import type { PrevisionJourComplet } from '../types/crous'

export interface EtiquetteJour {
  label: string
  ton: 'ferie' | 'vacances' | 'weekend' | 'ramadan' | 'stage'
}

/** Pastilles de contexte (férié, vacances, stage…) pour un jour prévu. */
export function etiquettesJour(d: PrevisionJourComplet): EtiquetteJour[] {
  const tags: EtiquetteJour[] = []
  if (d.isHoliday) tags.push({ label: 'Férié', ton: 'ferie' })
  if (d.isUniversityVacation) tags.push({ label: 'Vacances', ton: 'vacances' })
  if (d.isWeekend) tags.push({ label: 'Week-end', ton: 'weekend' })
  if (d.isRamadan) tags.push({ label: 'Ramadan', ton: 'ramadan' })
  if (d.isM2Internship) tags.push({ label: 'Stage M2', ton: 'stage' })
  if (d.isM1Internship) tags.push({ label: 'Stage M1', ton: 'stage' })
  if (d.isL2Internship) tags.push({ label: 'Stage L2', ton: 'stage' })
  return tags
}

export function estJourSpecial(d: PrevisionJourComplet): boolean {
  return etiquettesJour(d).length > 0
}

export interface StatsPrevisions {
  prochainService: PrevisionJourComplet | null
  totalRepas: number
  totalCours: number
  moyenneRepas: number
  moyenneEffectif: number
  minRepas: number
  pic: PrevisionJourComplet | null
  joursOuverts: number
  joursFermes: number
  joursSpeciaux: number
  tauxFrequentation: number
}

/** Indicateurs agrégés sur une liste de jours prévus (ordre chronologique). */
export function calculerStats(liste: PrevisionJourComplet[]): StatsPrevisions {
  const ouverts = liste
    .filter((d) => d.estOuvert)
    .sort((a, b) => a.date.localeCompare(b.date))

  const totalRepas = liste.reduce((acc, d) => acc + d.repasPredits, 0)
  const totalCours = liste.reduce((acc, d) => acc + d.nbCours, 0)
  const totalEffectif = ouverts.reduce((acc, d) => acc + d.effectifEstime, 0)
  const totalRepasOuverts = ouverts.reduce((acc, d) => acc + d.repasPredits, 0)

  return {
    prochainService: ouverts[0] ?? null,
    totalRepas,
    totalCours,
    moyenneRepas: ouverts.length > 0 ? Math.round(totalRepasOuverts / ouverts.length) : 0,
    moyenneEffectif: ouverts.length > 0 ? Math.round(totalEffectif / ouverts.length) : 0,
    minRepas: ouverts.length > 0 ? Math.min(...ouverts.map((d) => d.repasPredits)) : 0,
    pic:
      ouverts.length > 0
        ? ouverts.reduce((best, cur) => (cur.repasPredits > best.repasPredits ? cur : best))
        : null,
    joursOuverts: ouverts.length,
    joursFermes: liste.length - ouverts.length,
    joursSpeciaux: liste.filter(estJourSpecial).length,
    tauxFrequentation:
      totalEffectif > 0 ? Math.round((totalRepasOuverts / totalEffectif) * 100) : 0,
  }
}

export const nombreFr = (n: number) => n.toLocaleString('fr-FR')
