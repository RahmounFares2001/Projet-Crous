// Fausse API (« mock ») : elle renvoie des données d'exemple réalistes
// sans avoir besoin du serveur. Les fonctions ont EXACTEMENT la même
// signature que celles de http.ts, ce qui permet de passer de l'une à
// l'autre en changeant une seule ligne (voir api/index.ts).

import type { KpiDuJour, PrevisionJour, RepasServi } from '../types/kpi'
import { ajouterJours, aujourdhui, depuisIso, estWeekEnd, nomDuJour } from '../utils/dates'
import { estimerRepas, joursDeReference } from '../utils/estimation'

/** Marge acceptable autour de l'estimation (± 50 repas). */
const TOLERANCE_REPAS = 50

/** Faux délai réseau, pour voir les états de chargement. */
const DELAI_MS = 400

/**
 * Mettre à true pour tester l'écran « Pas encore assez de données »
 * (l'historique démarre alors vide).
 */
const SIMULER_AUCUNE_DONNEE = false

/** Attend un certain nombre de millisecondes. */
function attendre(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Fréquentation moyenne selon le jour de la semaine
 * (index 1 = lundi … 5 = vendredi). Lundi et mardi sont plus chargés.
 */
const BASE_PAR_JOUR = [0, 292, 286, 268, 258, 252]

/**
 * Petit nombre « pseudo-aléatoire » entre -1 et 1, toujours le même
 * pour une date donnée : les données ne changent pas à chaque rechargement.
 */
function bruit(iso: string): number {
  let hash = 0
  for (const caractere of iso) {
    hash = (hash * 31 + caractere.charCodeAt(0)) % 1000
  }
  return hash / 500 - 1
}

/** Construit 6 semaines d'historique (jours de service uniquement). */
function genererHistorique(): RepasServi[] {
  const historique: RepasServi[] = []
  const debut = ajouterJours(aujourdhui(), -42)

  for (let date = debut; date < aujourdhui(); date = ajouterJours(date, 1)) {
    if (estWeekEnd(date)) continue // la cafétéria est fermée le week-end

    const numeroJour = depuisIso(date).getDay()
    let servis = BASE_PAR_JOUR[numeroJour] + Math.round(bruit(date) * 22)

    // De temps en temps, une journée inhabituelle (examen, événement…)
    // pour avoir quelques jours « Hors tolérance » dans le tableau.
    const inhabituel = Math.abs(bruit(date + 'x')) > 0.85
    if (inhabituel) servis += 60

    historique.push({
      date,
      servis,
      pertes: Math.round(8 + Math.abs(bruit(date + 'p')) * 12),
      rupture: inhabituel,
    })
  }
  return historique
}

/** « Base de données » en mémoire : perdue au rechargement de la page. */
const repasEnMemoire: RepasServi[] = SIMULER_AUCUNE_DONNEE ? [] : genererHistorique()

/** Indicateurs du jour. */
export async function getKpiDuJour(): Promise<KpiDuJour> {
  await attendre(DELAI_MS)
  const date = aujourdhui()
  const jour = nomDuJour(date)
  const nbReference = joursDeReference(date, repasEnMemoire).length

  return {
    date,
    jour,
    repasEstimes: estimerRepas(date, repasEnMemoire),
    toleranceRepas: TOLERANCE_REPAS,
    effectifPresent: null, // Hyperplanning pas encore branché
    methode:
      nbReference === 1
        ? `repas servis le ${jour} précédent`
        : `moyenne des ${nbReference} derniers ${jour}s`,
  }
}

/** Prévision des 7 prochains jours (week-end compris, avec null). */
export async function getPrevision(): Promise<PrevisionJour[]> {
  await attendre(DELAI_MS)
  const prevision: PrevisionJour[] = []

  for (let i = 0; i < 7; i++) {
    const date = ajouterJours(aujourdhui(), i)
    prevision.push({
      date,
      jour: nomDuJour(date),
      repasEstimes: estWeekEnd(date) ? null : estimerRepas(date, repasEnMemoire),
    })
  }
  return prevision
}

/** Repas servis, éventuellement filtrés entre deux dates (incluses). */
export async function getRepas(from?: string, to?: string): Promise<RepasServi[]> {
  await attendre(DELAI_MS)
  return repasEnMemoire
    .filter((r) => (!from || r.date >= from) && (!to || r.date <= to))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((r) => ({ ...r })) // on renvoie des copies, comme le ferait une vraie API
}

/** Enregistre (ou remplace si la date existe déjà) les repas d'un jour. */
export async function ajouterRepas(repas: RepasServi): Promise<RepasServi> {
  await attendre(DELAI_MS)
  const index = repasEnMemoire.findIndex((r) => r.date === repas.date)
  if (index >= 0) {
    repasEnMemoire[index] = { ...repas }
  } else {
    repasEnMemoire.push({ ...repas })
  }
  return { ...repas }
}
