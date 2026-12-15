// Petites fonctions utilitaires pour manipuler les dates.
// On travaille avec des chaînes « AAAA-MM-JJ » (format ISO) : c'est ce que
// renvoie l'API et ce qu'attend un <input type="date">.

/** Transforme un objet Date en chaîne « AAAA-MM-JJ » (en heure locale). */
export function versIso(date: Date): string {
  const annee = date.getFullYear()
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${annee}-${mois}-${jour}`
}

/**
 * Transforme « AAAA-MM-JJ » en objet Date (à midi, heure locale).
 * Midi évite les décalages d'un jour liés aux fuseaux horaires.
 */
export function depuisIso(iso: string): Date {
  const [annee, mois, jour] = iso.split('-').map(Number)
  return new Date(annee, mois - 1, jour, 12)
}

/** Ajoute (ou retire si négatif) un nombre de jours à une date ISO. */
export function ajouterJours(iso: string, nbJours: number): string {
  const date = depuisIso(iso)
  date.setDate(date.getDate() + nbJours)
  return versIso(date)
}

/** Date du jour au format ISO. */
export function aujourdhui(): string {
  return versIso(new Date())
}

/** true si la date tombe un samedi ou un dimanche (cafétéria fermée). */
export function estWeekEnd(iso: string): boolean {
  const numeroJour = depuisIso(iso).getDay() // 0 = dimanche, 6 = samedi
  return numeroJour === 0 || numeroJour === 6
}

/** Dernier jour de service avant une date (on saute le week-end). */
export function jourDeServicePrecedent(iso: string): string {
  let date = ajouterJours(iso, -1)
  while (estWeekEnd(date)) {
    date = ajouterJours(date, -1)
  }
  return date
}

/** Nom du jour en minuscules : « mercredi ». */
export function nomDuJour(iso: string): string {
  return depuisIso(iso).toLocaleDateString('fr-FR', { weekday: 'long' })
}

/** Met la première lettre en majuscule. */
export function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

/** Format long : « Mercredi 9 décembre 2026 ». */
export function formatLong(iso: string): string {
  const texte = depuisIso(iso).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return majuscule(texte)
}

/** Format court avec le mois : « Mar 8 déc. ». */
export function formatCourt(iso: string): string {
  const date = depuisIso(iso)
  const jour = date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
  const mois = date.toLocaleDateString('fr-FR', { month: 'short' })
  return `${majuscule(jour)} ${date.getDate()} ${mois}`
}

/** Format très court pour les barres du graphique : « Mer 9 ». */
export function formatJourNumero(iso: string): string {
  const date = depuisIso(iso)
  const jour = date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
  return `${majuscule(jour)} ${date.getDate()}`
}
