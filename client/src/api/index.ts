// Point d'entrée unique de l'API : les composants importent TOUJOURS depuis
// « ../api » et jamais directement mock.ts ou http.ts.
//
// Comment basculer entre données d'exemple et vraies données ?
//   1. Copier client/.env.example en client/.env
//   2. Changer la ligne VITE_USE_MOCK :
//        VITE_USE_MOCK=true   → données d'exemple (mock.ts), sans serveur
//        VITE_USE_MOCK=false  → vraies données (http.ts), serveur NestJS requis
//   3. Relancer « npm run dev » (Vite ne relit le .env qu'au démarrage)
// Sans fichier .env, le mock est utilisé par défaut.

import * as mock from './mock'
import * as http from './http'

/** true si on affiche les données d'exemple (tout sauf « false »). */
export const MODE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

// On choisit l'implémentation une seule fois, au chargement de l'application.
const api = MODE_MOCK ? mock : http

export const { getKpiDuJour, getPrevision, getRepas, ajouterRepas } = api
