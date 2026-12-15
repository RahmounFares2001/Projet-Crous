// Tableau des derniers jours : estimé, servi, écart et statut.
// Le statut est toujours écrit en toutes lettres (pas seulement une couleur)
// pour rester lisible par tous, y compris les daltoniens.

import type { LigneHistorique } from '../utils/estimation'
import { formaterEcart } from '../utils/estimation'
import { formatCourt } from '../utils/dates'
import './TableauHistorique.css'

interface Props {
  /** Lignes déjà calculées, de la plus récente à la plus ancienne. */
  lignes: LigneHistorique[]
  chargement: boolean
  /** Nombre de jours à afficher. */
  nbJours?: number
}

/** Pastille de statut : texte + couleur. */
function Statut({ dansTolerance }: { dansTolerance: boolean | null }) {
  if (dansTolerance === null) {
    return <span className="tableau-sans-estimation">Pas d'estimation</span>
  }
  return dansTolerance ? (
    <span className="badge badge-ok">Dans la tolérance</span>
  ) : (
    <span className="badge badge-alerte">Hors tolérance</span>
  )
}

function TableauHistorique({ lignes, chargement, nbJours = 5 }: Props) {
  const lignesAffichees = lignes.slice(0, nbJours)

  return (
    <section className="carte historique">
      <h2 className="carte-titre" id="titre-historique">
        Derniers jours : estimé vs servi
      </h2>

      {chargement ? (
        <p className="historique-message">Chargement de l'historique…</p>
      ) : lignesAffichees.length === 0 ? (
        <p className="historique-message">Aucun repas saisi pour le moment.</p>
      ) : (
        // Le tableau défile horizontalement sur les petits écrans
        <div className="tableau-defilement">
          <table className="tableau" aria-labelledby="titre-historique">
            <thead>
              <tr>
                <th scope="col">Jour</th>
                <th scope="col" className="nombre">Estimé</th>
                <th scope="col" className="nombre">Servi</th>
                <th scope="col" className="nombre">Écart</th>
                <th scope="col">Statut</th>
              </tr>
            </thead>
            <tbody>
              {lignesAffichees.map((ligne) => (
                <tr key={ligne.date}>
                  <td>{formatCourt(ligne.date)}</td>
                  <td className="nombre">{ligne.estime ?? '—'}</td>
                  <td className="nombre">{ligne.servis}</td>
                  <td className="nombre">
                    {ligne.ecart === null ? '—' : formaterEcart(ligne.ecart)}
                  </td>
                  <td>
                    <Statut dansTolerance={ligne.dansTolerance} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default TableauHistorique
