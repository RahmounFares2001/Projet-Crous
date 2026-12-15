// Petite carte blanche réutilisable : un titre, une grosse valeur
// et un sous-texte. Utilisée trois fois sur l'écran d'accueil.

import './CarteKpi.css'

/** Couleur du sous-texte : neutre (gris), ok (vert) ou alerte (orange). */
export type CouleurKpi = 'neutre' | 'ok' | 'alerte'

interface Props {
  titre: string
  /** Valeur principale, déjà mise en forme (ex. « 251 », « 17 / 20 », « — »). */
  valeur: string
  sousTexte: string
  couleur?: CouleurKpi
}

function CarteKpi({ titre, valeur, sousTexte, couleur = 'neutre' }: Props) {
  return (
    <section className="carte carte-kpi">
      <h2 className="carte-kpi-titre">{titre}</h2>
      <p className="carte-kpi-valeur">{valeur}</p>
      <p className={`carte-kpi-sous-texte carte-kpi-${couleur}`}>{sousTexte}</p>
    </section>
  )
}

export default CarteKpi
