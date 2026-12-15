// Types partagés avec le backend : c'est le « contrat » de l'API.
// Les noms des champs doivent rester identiques à ceux renvoyés par le serveur.

/** Indicateurs du jour affichés en haut de l'écran. */
export interface KpiDuJour {
  /** Date du jour au format ISO (AAAA-MM-JJ). */
  date: string
  /** Nom du jour en français (ex. « mercredi »). */
  jour: string
  /** Nombre de repas estimés, ou null s'il n'y a pas assez d'historique. */
  repasEstimes: number | null
  /** Marge acceptable autour de l'estimation (ex. 50 → ± 50 repas). */
  toleranceRepas: number
  /** Étudiants présents le midi (null tant qu'Hyperplanning n'est pas branché). */
  effectifPresent: number | null
  /** Explication de la méthode de calcul (ex. « moyenne des 4 derniers mercredis »). */
  methode: string
}

/** Prévision pour un jour de service à venir. */
export interface PrevisionJour {
  date: string
  jour: string
  repasEstimes: number | null
}

/** Repas réellement servis un jour donné (saisis par la cafétéria). */
export interface RepasServi {
  date: string
  servis: number
  /** Nombre de repas jetés (facultatif). */
  pertes?: number
  /** true s'il y a eu une rupture de stock ce jour-là (facultatif). */
  rupture?: boolean
}
