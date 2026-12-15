// Hook personnalisé : centralise le chargement de TOUTES les données de
// l'écran (KPI du jour, prévision, historique des repas).
// Il renvoie aussi une fonction « recharger » à appeler après une saisie.

import { useCallback, useEffect, useState } from 'react'
import { getKpiDuJour, getPrevision, getRepas } from '../api'
import type { KpiDuJour, PrevisionJour, RepasServi } from '../types/kpi'
import { ajouterJours, aujourdhui } from '../utils/dates'

/** On charge 10 semaines d'historique : 4 semaines affichées + 4 pour les estimer. */
const JOURS_HISTORIQUE = 70

/** Toutes les données de l'écran, chargées ensemble. */
export interface Donnees {
  kpi: KpiDuJour
  prevision: PrevisionJour[]
  repas: RepasServi[]
}

export function useDonnees() {
  const [donnees, setDonnees] = useState<Donnees | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  // Changer ce numéro relance le chargement (voir le useEffect plus bas)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let annule = false // évite de mettre à jour un composant démonté

    // Les trois appels partent en même temps (Promise.all)
    Promise.all([
      getKpiDuJour(),
      getPrevision(),
      getRepas(ajouterJours(aujourdhui(), -JOURS_HISTORIQUE), aujourdhui()),
    ])
      .then(([kpi, prevision, repas]) => {
        if (annule) return
        setDonnees({ kpi, prevision, repas })
        setErreur(null)
      })
      .catch((e: unknown) => {
        if (annule) return
        setErreur(e instanceof Error ? e.message : 'Erreur inconnue')
      })

    return () => {
      annule = true
    }
  }, [version])

  /** Relance le chargement de toutes les données. */
  const recharger = useCallback(() => setVersion((v) => v + 1), [])

  // « chargement » n'est vrai que pendant le tout premier chargement :
  // lors d'un rechargement, on garde les anciennes données affichées.
  const chargement = donnees === null && erreur === null

  return { donnees, chargement, erreur, recharger }
}
