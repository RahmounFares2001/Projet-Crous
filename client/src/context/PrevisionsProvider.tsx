import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  chargerComparaison,
  chargerPrevisions,
  chargerStatutSync,
  MODE_MOCK,
  type Comparaison,
  type PredictionRunInfo,
  type SyncStatusInfo,
} from '../api/crousApi'
import {
  DATE_MAX_PREVISION,
  DATE_MIN_PREVISION,
  PREVISIONS_DEMO,
} from '../data/mockPredictions'
import type { PrevisionJourComplet } from '../types/crous'
import { ajouterJours, aujourdhui } from '../utils/dates'
import { PrevisionsCtx } from './previsionsContext'

interface Etat {
  previsions: PrevisionJourComplet[]
  mae: number | null
  comparaison: Comparaison | null
  run: PredictionRunInfo | null
  sync: SyncStatusInfo | null
}

async function recupererTout(): Promise<Etat> {
  const [res, sync, comparaison] = await Promise.all([
    chargerPrevisions(),
    chargerStatutSync().catch(() => null),
    chargerComparaison().catch(() => null),
  ])
  const maeReel =
    comparaison && comparaison.mae !== null ? Math.round(comparaison.mae) : null
  return {
    previsions: res.previsions,
    mae: maeReel,
    comparaison,
    run: res.run,
    sync,
  }
}

export function PrevisionsProvider({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<Etat>({
    previsions: MODE_MOCK ? PREVISIONS_DEMO : [],
    mae: null,
    comparaison: null,
    run: null,
    sync: null,
  })
  const [chargement, setChargement] = useState<boolean>(!MODE_MOCK)
  const [actualisation, setActualisation] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    if (MODE_MOCK) return
    let actif = true
    recupererTout()
      .then((data) => {
        if (!actif) return
        setEtat(data)
        setErreur(null)
      })
      .catch((err: unknown) => {
        if (!actif) return
        setErreur(err instanceof Error ? err.message : 'Serveur indisponible')
      })
      .finally(() => {
        if (actif) setChargement(false)
      })
    return () => {
      actif = false
    }
  }, [])

  const recharger = useCallback(async () => {
    if (MODE_MOCK) return
    setActualisation(true)
    try {
      setEtat(await recupererTout())
      setErreur(null)
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Serveur indisponible')
    } finally {
      setActualisation(false)
    }
  }, [])

  const { previsions } = etat
  const dateMin = useMemo(
    () =>
      previsions.length > 0
        ? previsions[0].date
        : MODE_MOCK
          ? DATE_MIN_PREVISION
          : aujourdhui(),
    [previsions],
  )
  const dateMax = useMemo(
    () =>
      previsions.length > 0
        ? previsions[previsions.length - 1].date
        : MODE_MOCK
          ? DATE_MAX_PREVISION
          : ajouterJours(aujourdhui(), 29),
    [previsions],
  )

  const valeur = useMemo(
    () => ({
      ...etat,
      dateMin,
      dateMax,
      chargement,
      actualisation,
      erreur,
      recharger,
    }),
    [etat, dateMin, dateMax, chargement, actualisation, erreur, recharger],
  )

  return <PrevisionsCtx.Provider value={valeur}>{children}</PrevisionsCtx.Provider>
}
