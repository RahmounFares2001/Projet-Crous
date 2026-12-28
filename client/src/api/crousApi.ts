import { FORMULES_INITIALES } from '../data/mockFormules'
import { MAE_MODELE_DEMO, PREVISIONS_DEMO } from '../data/mockPredictions'
import type {
  CategorieFormule,
  FormuleRepas,
  NouvelleVentePayload,
  PrevisionJourComplet,
  VenteReelle,
} from '../types/crous'
import { aujourdhui } from '../utils/dates'

export const MODE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

type ApiFormulaCategory =
  | 'BOURSIER_1_EURO'
  | 'CLASSIQUE'
  | 'VEGETARIEN'
  | 'EXPRESS'

interface ApiDailyPrediction {
  targetDate: string
  dayOfWeek: string
  nbCours: number
  effectifPronote: number
  estimatedEffectif: number
  predictedMeals: number
  marginError: number
  isOpen: boolean
  isHoliday: boolean
  isUniversityVacation: boolean
  isWeekend: boolean
  isRamadan: boolean
  isM2Internship: boolean
  isM1Internship: boolean
  isL2Internship: boolean
}

export interface PredictionRunInfo {
  id: number
  modelName: string
  modelVersion: string
  trainMinDate: string
  trainMaxDate: string
  trainRows: number
  valMae: number | null
  valRmse: number | null
  horizonDays: number
}

interface ApiPredictionsResponse {
  run: PredictionRunInfo | null
  predictions: ApiDailyPrediction[]
}

interface ApiFormula {
  id: string
  name: string
  category: ApiFormulaCategory
  priceCents: number
  description: string | null
  active: boolean
  availableDays: string[]
  tags: string[]
  menu: {
    entree: string
    mainCourse: string
    sideDish: string
    dessert: string
    drink: string
    extras: string[]
  } | null
}

const VERS_CATEGORIE_UI: Record<ApiFormulaCategory, CategorieFormule> = {
  BOURSIER_1_EURO: 'Boursier 1 €',
  CLASSIQUE: 'Classique',
  VEGETARIEN: 'Végétarien',
  EXPRESS: 'Express',
}

const VERS_CATEGORIE_API: Record<CategorieFormule, ApiFormulaCategory> = {
  'Boursier 1 €': 'BOURSIER_1_EURO',
  Classique: 'CLASSIQUE',
  Végétarien: 'VEGETARIEN',
  Express: 'EXPRESS',
}

function formaterPrixCents(cents: number): string {
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`
}

function parserPrixEnCentimes(prix: string): number {
  const propre = prix.replace(/[^\d.,]/g, '').replace(',', '.')
  const valeur = Number.parseFloat(propre)
  if (!Number.isFinite(valeur) || valeur < 0) return 100
  return Math.round(valeur * 100)
}

function mapperFormule(api: ApiFormula): FormuleRepas {
  return {
    id: api.id,
    nom: api.name,
    categorie: VERS_CATEGORIE_UI[api.category] ?? 'Classique',
    prix: formaterPrixCents(api.priceCents),
    description: api.description ?? '',
    active: api.active,
    joursDisponibles: api.availableDays,
    tags: api.tags,
    menu: {
      entree: api.menu?.entree ?? 'Entrée du jour',
      platPrincipal: api.menu?.mainCourse ?? 'Plat du jour',
      accompagnement: api.menu?.sideDish ?? 'Accompagnement',
      dessert: api.menu?.dessert ?? 'Dessert',
      boisson: api.menu?.drink ?? 'Eau fraîche',
      extras: api.menu?.extras ?? [],
    },
  }
}

function versPayloadFormule(formule: FormuleRepas) {
  return {
    name: formule.nom,
    category: VERS_CATEGORIE_API[formule.categorie],
    priceCents: parserPrixEnCentimes(formule.prix),
    description: formule.description,
    active: formule.active,
    availableDays: formule.joursDisponibles,
    tags: formule.tags,
    menu: {
      entree: formule.menu.entree,
      mainCourse: formule.menu.platPrincipal,
      sideDish: formule.menu.accompagnement,
      dessert: formule.menu.dessert,
      drink: formule.menu.boisson,
      extras: formule.menu.extras,
    },
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    let detail = ''
    try {
      const body = (await res.json()) as { message?: string | string[] }
      detail = Array.isArray(body.message)
        ? body.message.join(', ')
        : (body.message ?? '')
    } catch {
      // ignore non-json error body
    }
    throw new Error(`Erreur ${res.status}${detail ? ` : ${detail}` : ''}`)
  }
  return res.json() as Promise<T>
}

export async function chargerPrevisions(): Promise<{
  previsions: PrevisionJourComplet[]
  mae: number
  run: PredictionRunInfo | null
}> {
  if (MODE_MOCK) {
    return { previsions: PREVISIONS_DEMO, mae: MAE_MODELE_DEMO, run: null }
  }

  const data = await fetchJson<ApiPredictionsResponse>(
    `/api/predictions?from=${encodeURIComponent(aujourdhui())}`,
  )
  const previsions: PrevisionJourComplet[] = data.predictions.map((p) => ({
    date: p.targetDate.slice(0, 10),
    jour: p.dayOfWeek,
    nbCours: p.nbCours,
    effectifPronote: p.effectifPronote,
    effectifEstime: p.estimatedEffectif,
    repasPredits: p.predictedMeals,
    estOuvert: p.isOpen,
    isHoliday: p.isHoliday,
    isUniversityVacation: p.isUniversityVacation,
    isWeekend: p.isWeekend,
    isRamadan: p.isRamadan,
    isM2Internship: p.isM2Internship,
    isM1Internship: p.isM1Internship,
    isL2Internship: p.isL2Internship,
  }))
  const mae =
    data.run?.valMae !== null && data.run?.valMae !== undefined
      ? Math.round(data.run.valMae)
      : MAE_MODELE_DEMO
  return { previsions, mae, run: data.run }
}

export async function chargerFormules(): Promise<FormuleRepas[]> {
  if (MODE_MOCK) {
    return FORMULES_INITIALES
  }
  const liste = await fetchJson<ApiFormula[]>('/api/formulas')
  return liste.map(mapperFormule)
}

export async function creerFormuleApi(formule: FormuleRepas): Promise<FormuleRepas> {
  const created = await fetchJson<ApiFormula>('/api/formulas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(versPayloadFormule(formule)),
  })
  return mapperFormule(created)
}

export async function modifierFormuleApi(
  formule: FormuleRepas,
): Promise<FormuleRepas> {
  const updated = await fetchJson<ApiFormula>(
    `/api/formulas/${encodeURIComponent(formule.id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(versPayloadFormule(formule)),
    },
  )
  return mapperFormule(updated)
}

export async function basculerFormuleApi(id: string): Promise<FormuleRepas> {
  const updated = await fetchJson<ApiFormula>(
    `/api/formulas/${encodeURIComponent(id)}/toggle`,
    { method: 'PATCH' },
  )
  return mapperFormule(updated)
}

export async function supprimerFormuleApi(id: string): Promise<void> {
  await fetchJson(`/api/formulas/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export interface SyncStatusInfo {
  isRunning: boolean
  cronSchedule: string
  lastRunAt: string | null
  lastStatus: 'never' | 'success' | 'error'
  lastError: string | null
}

export interface PredictionRunSummary extends PredictionRunInfo {
  notes: string | null
  createdAt: string
  _count?: { predictions: number }
}

export async function chargerRuns(): Promise<PredictionRunSummary[]> {
  if (MODE_MOCK) return []
  return fetchJson<PredictionRunSummary[]>('/api/predictions/runs')
}

export interface ComparaisonItem {
  date: string
  dayOfWeek: string
  predictedMeals: number
  actualMeals: number
  error: number
  absError: number
}

export interface Comparaison {
  count: number
  mae: number | null
  items: ComparaisonItem[]
}

export async function chargerComparaison(): Promise<Comparaison> {
  if (MODE_MOCK) return { count: 0, mae: null, items: [] }
  return fetchJson<Comparaison>('/api/predictions/compare')
}

export async function chargerStatutSync(): Promise<SyncStatusInfo> {
  if (MODE_MOCK) {
    return {
      isRunning: false,
      cronSchedule: '0 3 * * 0 (Europe/Paris)',
      lastRunAt: null,
      lastStatus: 'never',
      lastError: null,
    }
  }
  return fetchJson<SyncStatusInfo>('/api/sync/status')
}

export async function chargerVentes(): Promise<VenteReelle[]> {
  if (MODE_MOCK) {
    return []
  }
  const liste = await fetchJson<VenteReelle[]>('/api/sales')
  return liste.map((v) => ({
    ...v,
    date: v.date.slice(0, 10),
  }))
}

export async function enregistrerVenteApi(
  payload: NouvelleVentePayload,
): Promise<VenteReelle> {
  const saved = await fetchJson<VenteReelle>('/api/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return {
    ...saved,
    date: saved.date.slice(0, 10),
  }
}
