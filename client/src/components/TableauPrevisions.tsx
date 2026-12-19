import { useState } from 'react'
import type { PrevisionJourComplet } from '../types/crous'
import { ajouterJours, aujourdhui, formatCourt } from '../utils/dates'
import './TableauPrevisions.css'

interface Props {
  donnees: PrevisionJourComplet[]
  onReinitialiserFiltres: () => void
}

function resumeContexte(d: PrevisionJourComplet): { label: string; classe: string } {
  if (d.isHoliday) return { label: 'Jour férié', classe: 'tag-alerte' }
  if (d.isRamadan) return { label: 'Ramadan', classe: 'tag-ambre' }
  if (d.isUniversityVacation) return { label: 'Vacances univ.', classe: 'tag-ciel' }
  if (d.isM2Internship || d.isM1Internship || d.isL2Internship) {
    return { label: 'Période de stages', classe: 'tag-indigo' }
  }
  if (d.isWeekend) return { label: 'Week-end', classe: 'tag-neutre' }
  return { label: 'Cours standard', classe: 'tag-standard' }
}

function statutCharge(d: PrevisionJourComplet): { label: string; classe: string } {
  if (!d.estOuvert || d.repasPredits === 0) {
    return { label: 'Fermé', classe: 'charge-ferme' }
  }
  if (d.repasPredits >= 700) {
    return { label: 'Forte affluence', classe: 'charge-forte' }
  }
  if (d.repasPredits >= 300) {
    return { label: 'Normal', classe: 'charge-normale' }
  }
  return { label: 'Modéré', classe: 'charge-faible' }
}

function TableauPrevisions({ donnees, onReinitialiserFiltres }: Props) {
  const [toutAfficher, setToutAfficher] = useState(false)
  const dateAujourdhui = aujourdhui()
  const dateDemain = ajouterJours(dateAujourdhui, 1)

  const maxRepas = Math.max(1, ...donnees.map((d) => d.repasPredits))
  const totalRepas = donnees.reduce((acc, d) => acc + d.repasPredits, 0)
  const limite = toutAfficher ? donnees.length : 15
  const lignesVisibles = donnees.slice(0, limite)

  return (
    <section className="carte tableau-previsions-carte">
      <div className="tableau-entete">
        <div>
          <h2 className="carte-titre" id="titre-tableau-prev">
            Repas à préparer · Détail par jour
          </h2>
          <p className="tableau-sous-titre">
            Total à préparer sur la période filtrée :{' '}
            <strong>{totalRepas.toLocaleString('fr-FR')}</strong> repas
          </p>
        </div>

        {donnees.length > 15 && (
          <button
            type="button"
            className="bouton-secondaire"
            onClick={() => setToutAfficher((v) => !v)}
          >
            {toutAfficher
              ? 'Afficher les 15 premiers'
              : `Voir tout (${donnees.length} jours)`}
          </button>
        )}
      </div>

      {donnees.length === 0 ? (
        <div className="tableau-etat-vide">
          <p>Aucun jour ne correspond aux filtres sélectionnés.</p>
          <button
            type="button"
            className="bouton"
            onClick={onReinitialiserFiltres}
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="tableau-defilement">
          <table className="tableau-prev" aria-labelledby="titre-tableau-prev">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col" className="nombre">
                  Effectif est.
                </th>
                <th scope="col" className="col-repas">
                  Repas à préparer
                </th>
                <th scope="col">Statut</th>
                <th scope="col">Contexte</th>
              </tr>
            </thead>
            <tbody>
              {lignesVisibles.map((d) => {
                const charge = statutCharge(d)
                const contexte = resumeContexte(d)
                const pct =
                  d.repasPredits > 0 ? Math.max(4, (d.repasPredits / maxRepas) * 100) : 0

                return (
                  <tr key={d.date} className={!d.estOuvert ? 'ligne-fermee' : ''}>
                    <td>
                      <div className="cellule-date-bloc">
                        <span className="cellule-date-ligne">
                          <span className="cellule-date">{formatCourt(d.date)}</span>
                          {d.date === dateAujourdhui && (
                            <span className="badge-relatif">Aujourd’hui</span>
                          )}
                          {d.date === dateDemain && (
                            <span className="badge-relatif badge-relatif-demain">Demain</span>
                          )}
                        </span>
                        <span className="cellule-jour">{d.jour}</span>
                      </div>
                    </td>
                    <td className="nombre">
                      {d.estOuvert
                        ? `${d.effectifEstime.toLocaleString('fr-FR')} étud.`
                        : '—'}
                    </td>
                    <td className="col-repas">
                      <div className="repas-cellule">
                        <span className="repas-nombre">
                          {d.repasPredits.toLocaleString('fr-FR')}
                        </span>
                        <span className="repas-jauge" aria-hidden="true">
                          <span
                            className="repas-jauge-remplissage"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`pill-charge ${charge.classe}`}>
                        {charge.label}
                      </span>
                    </td>
                    <td>
                      <span className={`tag-ctx ${contexte.classe}`}>
                        {contexte.label}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default TableauPrevisions
