// Graphique en barres verticales (en CSS, sans librairie) des prochains
// jours de service. Le samedi et le dimanche sont retirés.
// Une barre est plus foncée quand le jour est chargé (≥ 280 repas).

import type { PrevisionJour } from '../types/kpi'
import { estWeekEnd, formatJourNumero, formatLong } from '../utils/dates'
import './PrevisionSemaine.css'

/** À partir de ce nombre de repas, le jour est considéré comme chargé. */
const SEUIL_JOUR_CHARGE = 280

/** Hauteur (en pixels) de la plus grande barre. */
const HAUTEUR_MAX_BARRE = 160

interface Props {
  prevision: PrevisionJour[]
  chargement: boolean
}

function PrevisionSemaine({ prevision, chargement }: Props) {
  // On ne garde que les jours de service (pas le week-end)
  const joursDeService = prevision.filter((p) => !estWeekEnd(p.date))

  // La plus grande valeur sert d'échelle : sa barre fait HAUTEUR_MAX_BARRE px
  const valeurMax = Math.max(1, ...joursDeService.map((p) => p.repasEstimes ?? 0))

  return (
    <section className="carte prevision">
      <div className="prevision-entete">
        <h2 className="carte-titre">
          Prévision des {joursDeService.length || 5} prochains jours de service
        </h2>
        <p className="prevision-legende">
          Barre foncée = jour chargé (≥ {SEUIL_JOUR_CHARGE})
        </p>
      </div>

      {chargement ? (
        <p className="prevision-message">Chargement de la prévision…</p>
      ) : joursDeService.length === 0 ? (
        <p className="prevision-message">Aucune prévision disponible.</p>
      ) : (
        <ul className="prevision-barres">
          {joursDeService.map((p) => {
            const charge = p.repasEstimes !== null && p.repasEstimes >= SEUIL_JOUR_CHARGE
            const hauteur =
              p.repasEstimes === null ? 0 : (p.repasEstimes / valeurMax) * HAUTEUR_MAX_BARRE

            return (
              <li key={p.date} className="prevision-colonne">
                {/* Phrase complète lue par les lecteurs d'écran */}
                <span className="visuellement-cache">
                  {formatLong(p.date)} :{' '}
                  {p.repasEstimes === null
                    ? 'pas encore d’estimation'
                    : `${p.repasEstimes} repas estimés${charge ? ', jour chargé' : ''}`}
                </span>

                {/* Partie visuelle (cachée aux lecteurs d'écran : déjà lue au-dessus) */}
                <span className="prevision-valeur" aria-hidden="true">
                  {p.repasEstimes ?? '—'}
                </span>
                <div
                  className={`prevision-barre ${charge ? 'prevision-barre-chargee' : ''}`}
                  style={{ height: `${hauteur}px` }}
                  aria-hidden="true"
                />
                <span className="prevision-jour" aria-hidden="true">
                  {formatJourNumero(p.date)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default PrevisionSemaine
