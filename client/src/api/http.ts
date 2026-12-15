// Vraie API : appels au serveur NestJS avec fetch.
// En développement, Vite redirige /api vers http://localhost:3000
// (voir le « proxy » dans vite.config.ts).
// Les fonctions ont la même signature que celles de mock.ts.

import type { KpiDuJour, PrevisionJour, RepasServi } from '../types/kpi'

/**
 * Fait une requête et renvoie le JSON de la réponse.
 * Lance une erreur claire si le serveur répond avec un code d'erreur.
 */
async function requete<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options)

  if (!response.ok) {
    // On essaie de récupérer le message renvoyé par NestJS ({ message: ... })
    let detail = ''
    try {
      const corps = await response.json()
      detail = Array.isArray(corps.message) ? corps.message.join(', ') : (corps.message ?? '')
    } catch {
      // Le corps n'est pas du JSON : on garde seulement le code HTTP
    }
    throw new Error(
      `Erreur ${response.status} lors de l'appel à ${url}${detail ? ` : ${detail}` : ''}`,
    )
  }

  return response.json() as Promise<T>
}

/** GET /api/kpi/today */
export function getKpiDuJour(): Promise<KpiDuJour> {
  return requete<KpiDuJour>('/api/kpi/today')
}

/** GET /api/forecast?days=7 */
export function getPrevision(): Promise<PrevisionJour[]> {
  return requete<PrevisionJour[]>('/api/forecast?days=7')
}

/** GET /api/meals?from=AAAA-MM-JJ&to=AAAA-MM-JJ (paramètres facultatifs) */
export function getRepas(from?: string, to?: string): Promise<RepasServi[]> {
  const parametres = new URLSearchParams()
  if (from) parametres.set('from', from)
  if (to) parametres.set('to', to)
  const query = parametres.toString()
  return requete<RepasServi[]>(`/api/meals${query ? `?${query}` : ''}`)
}

/** POST /api/meals avec le repas en JSON dans le corps de la requête. */
export function ajouterRepas(repas: RepasServi): Promise<RepasServi> {
  return requete<RepasServi>('/api/meals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(repas),
  })
}
