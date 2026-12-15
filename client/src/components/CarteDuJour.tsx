// Grande carte verte : nombre de repas à préparer aujourd'hui.
// Trois états possibles :
//   1. chargement  → message d'attente
//   2. pas assez de données (repasEstimes === null) → carte en pointillés
//   3. normal      → gros chiffre + fourchette + méthode

import type { KpiDuJour } from '../types/kpi'
import './CarteDuJour.css'

interface Props {
  /** Indicateurs du jour (null tant qu'ils ne sont pas chargés). */
  kpi: KpiDuJour | null
  chargement: boolean
}

function CarteDuJour({ kpi, chargement }: Props) {
  // 1. Chargement en cours
  if (chargement || kpi === null) {
    return (
      <section className="carte-du-jour" aria-busy="true">
        <p className="carte-du-jour-titre">Repas à préparer aujourd'hui</p>
        <p className="carte-du-jour-chargement">Calcul en cours…</p>
      </section>
    )
  }

  // 2. Pas encore assez d'historique pour estimer
  if (kpi.repasEstimes === null) {
    return (
      <section className="carte-du-jour-vide">
        <p className="carte-du-jour-vide-titre">Repas à préparer aujourd'hui</p>
        <p className="carte-du-jour-vide-message">Pas encore assez de données</p>
        <p className="carte-du-jour-vide-texte">
          Il faut au moins un {kpi.jour} déjà saisi pour calculer une estimation.
          Saisissez les repas servis des jours précédents.
        </p>
        {/* Lien vers le formulaire de saisie (id="saisie" dans FormulaireRepas) */}
        <a className="bouton carte-du-jour-vide-bouton" href="#saisie">
          Saisir les repas servis
        </a>
      </section>
    )
  }

  // 3. Cas normal : on calcule la fourchette acceptable
  const minimum = Math.max(0, kpi.repasEstimes - kpi.toleranceRepas)
  const maximum = kpi.repasEstimes + kpi.toleranceRepas

  return (
    <section className="carte-du-jour">
      <p className="carte-du-jour-titre">Repas à préparer aujourd'hui</p>
      <p className="carte-du-jour-chiffre">{kpi.repasEstimes}</p>
      <p className="carte-du-jour-fourchette">
        Fourchette acceptable :{' '}
        <strong>
          {minimum} – {maximum}
        </strong>{' '}
        (± {kpi.toleranceRepas} repas)
      </p>
      <p className="carte-du-jour-methode">Méthode : {kpi.methode}</p>
    </section>
  )
}

export default CarteDuJour
