// Calculs autour de l'estimation des repas.
//
// Méthode (la même que celle annoncée sur la carte du jour) :
// l'estimation d'un jour = moyenne des repas servis les 4 derniers
// mêmes jours de la semaine (ex. pour un mercredi : les 4 mercredis précédents).
//
// Ces fonctions sont utilisées par le mock ET par le tableau d'historique
// (pour afficher l'« estimé » des jours passés).

import type { RepasServi } from '../types/kpi'
import { depuisIso } from './dates'

/** Nombre de semaines prises en compte dans la moyenne. */
export const NB_SEMAINES_REFERENCE = 4

/**
 * Renvoie les repas servis des derniers mêmes jours de la semaine,
 * strictement AVANT la date donnée (du plus récent au plus ancien).
 */
export function joursDeReference(
  date: string,
  historique: RepasServi[],
  nb = NB_SEMAINES_REFERENCE,
): RepasServi[] {
  const jourCible = depuisIso(date).getDay()
  return historique
    .filter((r) => r.date < date && depuisIso(r.date).getDay() === jourCible)
    .sort((a, b) => (a.date < b.date ? 1 : -1)) // tri du plus récent au plus ancien
    .slice(0, nb)
}

/** Estimation pour une date, ou null s'il n'y a aucun jour de référence. */
export function estimerRepas(date: string, historique: RepasServi[]): number | null {
  const reference = joursDeReference(date, historique)
  if (reference.length === 0) {
    return null
  }
  const total = reference.reduce((somme, r) => somme + r.servis, 0)
  return Math.round(total / reference.length)
}

/** Écart = servis − estimés (positif : on a servi plus que prévu). */
export function calculerEcart(servis: number, estimes: number): number {
  return servis - estimes
}

/** true si l'écart reste dans la marge acceptable (ex. ± 50). */
export function estDansTolerance(ecart: number, tolerance: number): boolean {
  return Math.abs(ecart) <= tolerance
}

/** Affiche un écart avec son signe : « +12 », « −12 », « 0 ». */
export function formaterEcart(ecart: number): string {
  if (ecart > 0) return `+${ecart}`
  if (ecart < 0) return `−${Math.abs(ecart)}` // vrai signe moins typographique
  return '0'
}
