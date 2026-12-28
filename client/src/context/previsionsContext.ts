import { createContext, useContext } from 'react'
import type { Comparaison, PredictionRunInfo, SyncStatusInfo } from '../api/crousApi'
import type { PrevisionJourComplet } from '../types/crous'

export interface PrevisionsContexte {
  previsions: PrevisionJourComplet[]
  mae: number | null
  comparaison: Comparaison | null
  run: PredictionRunInfo | null
  sync: SyncStatusInfo | null
  dateMin: string
  dateMax: string
  chargement: boolean
  actualisation: boolean
  erreur: string | null
  recharger: () => Promise<void>
}

export const PrevisionsCtx = createContext<PrevisionsContexte | null>(null)

export function usePrevisions(): PrevisionsContexte {
  const ctx = useContext(PrevisionsCtx)
  if (!ctx) throw new Error('usePrevisions doit être utilisé dans <PrevisionsProvider>')
  return ctx
}
