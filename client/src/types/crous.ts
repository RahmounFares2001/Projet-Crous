/** Pages disponibles dans l'interface CROUS */
export type PageActive = 'dashboard' | 'formules' | 'nouvelle-formule' | 'ventes'

/** Prévision journalière issue du modèle LightGBM + contexte PRONOTE/calendrier */
export interface PrevisionJourComplet {
  date: string
  jour: string
  nbCours: number
  effectifPronote: number
  effectifEstime: number
  repasPredits: number
  estOuvert: boolean
  isHoliday: boolean
  isUniversityVacation: boolean
  isWeekend: boolean
  isRamadan: boolean
  isM2Internship: boolean
  isM1Internship: boolean
  isL2Internship: boolean
}

export type HorizonRapide = '7' | '14' | '30' | '60' | 'tout' | 'perso'
export type ModeOuverture = 'tous' | 'ouverts' | 'fermes'
export type TriPrevision = 'date-asc' | 'date-desc' | 'repas-desc' | 'effectif-desc'

export type ContexteFiltre =
  | 'vacances'
  | 'weekend'
  | 'ramadan'
  | 'stage'
  | 'ferie'
  | 'pic'

export interface FiltresPrevision {
  horizon: HorizonRapide
  dateDebut: string
  dateFin: string
  joursSemaine: number[] // 0=Lun .. 6=Dim
  ouverture: ModeOuverture
  contextes: ContexteFiltre[]
  recherche: string
  tri: TriPrevision
}

export type CategorieFormule =
  | 'Boursier 1 €'
  | 'Classique'
  | 'Végétarien'
  | 'Express'

export interface MenuFormule {
  entree: string
  platPrincipal: string
  accompagnement: string
  dessert: string
  boisson: string
  extras: string[]
}

export interface FormuleRepas {
  id: string
  nom: string
  categorie: CategorieFormule
  prix: string
  description: string
  active: boolean
  joursDisponibles: string[]
  tags: string[]
  menu: MenuFormule
}

export interface VenteReelle {
  id: number
  date: string
  dayOfWeek: string
  studentEffectif: number | null
  mealsServed: number
  losses: number
  stockout: boolean
  notes: string | null
  source: string
}

export interface NouvelleVentePayload {
  date: string
  mealsServed: number
  studentEffectif?: number
  losses?: number
  stockout?: boolean
  notes?: string
}
