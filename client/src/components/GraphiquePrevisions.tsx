import { useState } from 'react'
import type { PrevisionJourComplet } from '../types/crous'
import { MAE_MODELE_DEMO } from '../data/mockPredictions'
import { formatCourt, formatJourNumero } from '../utils/dates'
import './GraphiquePrevisions.css'

interface Props {
  donnees: PrevisionJourComplet[]
}

const SEUIL_PIC = 700
const HAUTEUR_SVG = 250
const MARGE_HAUT = 16
const MARGE_BAS = 34
const MARGE_GAUCHE = 42
const MARGE_DROITE = 16

function GraphiquePrevisions({ donnees }: Props) {
  const [afficherEffectif, setAfficherEffectif] = useState(true)
  const [indexSurvole, setIndexSurvole] = useState<number | null>(null)

  const series = [...donnees].sort((a, b) => a.date.localeCompare(b.date))
  const maxVal = Math.max(
    100,
    ...series.map((d) =>
      Math.max(d.repasPredits, afficherEffectif ? d.effectifEstime : 0),
    ),
  )
  const echelleY = Math.ceil(maxVal / 200) * 200

  const pasX = series.length > 45 ? 24 : series.length > 24 ? 32 : 42
  const largeurUtile = Math.max(600, series.length * pasX)
  const largeurTotale = MARGE_GAUCHE + largeurUtile + MARGE_DROITE
  const hauteurTrace = HAUTEUR_SVG - MARGE_HAUT - MARGE_BAS

  function coordY(valeur: number): number {
    return MARGE_HAUT + hauteurTrace - (valeur / echelleY) * hauteurTrace
  }

  function coordX(idx: number): number {
    if (series.length <= 1) return MARGE_GAUCHE + largeurUtile / 2
    return MARGE_GAUCHE + (idx + 0.5) * (largeurUtile / series.length)
  }

  const largeurBarre = Math.min(22, Math.max(8, largeurUtile / Math.max(series.length, 1) - 9))
  const graduations = [0, 0.5, 1].map((ratio) => Math.round(echelleY * ratio))

  const pointsEffectif = series
    .map((d, i) => `${coordX(i).toFixed(1)},${coordY(d.effectifEstime).toFixed(1)}`)
    .join(' ')

  const jourActif =
    indexSurvole !== null && series[indexSurvole] ? series[indexSurvole] : null

  return (
    <section className="carte graphique-carte">
      <div className="graphique-entete">
        <div>
          <h2 className="carte-titre">Repas à préparer sur les prochains jours</h2>
          <p className="graphique-sous-titre">
            Survolez une barre pour voir la quantité à préparer et sa fourchette.
          </p>
        </div>

        <button
          type="button"
          className={`toggle-courbe ${afficherEffectif ? 'toggle-courbe-actif' : ''}`}
          onClick={() => setAfficherEffectif((v) => !v)}
        >
          <span className="point-ambre" aria-hidden="true" />
          Courbe effectif estimé
        </button>
      </div>

      {series.length === 0 ? (
        <div className="graphique-vide">
          Aucun jour ne correspond aux filtres sélectionnés.
        </div>
      ) : (
        <>
          <div className="graphique-zone-scroll">
            <svg
              className="graphique-svg"
              viewBox={`0 0 ${largeurTotale} ${HAUTEUR_SVG}`}
              style={{ minWidth: `${Math.min(largeurTotale, 900)}px` }}
              role="img"
              aria-label="Graphique des prévisions journalières de repas"
              onMouseLeave={() => setIndexSurvole(null)}
            >
              {graduations.map((g) => {
                const y = coordY(g)
                return (
                  <g key={g}>
                    <line
                      x1={MARGE_GAUCHE}
                      x2={largeurTotale - MARGE_DROITE}
                      y1={y}
                      y2={y}
                      className="grille-ligne"
                    />
                    <text
                      x={MARGE_GAUCHE - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="axe-label"
                    >
                      {g}
                    </text>
                  </g>
                )
              })}

              {series.map((d, i) => {
                const xCentre = coordX(i)
                const xBarre = xCentre - largeurBarre / 2
                const yBarre = coordY(d.repasPredits)
                const hBarre = Math.max(d.estOuvert ? 4 : 2, coordY(0) - yBarre)
                const estSurvole = indexSurvole === i

                let classeBarre = 'barre-normale'
                if (!d.estOuvert) classeBarre = 'barre-fermee'
                else if (d.repasPredits >= SEUIL_PIC) classeBarre = 'barre-pic'
                else if (d.isWeekend || d.repasPredits < 200) classeBarre = 'barre-faible'

                const pasLabel = Math.max(1, Math.ceil(series.length / 8))
                const montrerLabel =
                  series.length <= 12 ||
                  i === 0 ||
                  i === series.length - 1 ||
                  (i % pasLabel === 0 && series.length - 1 - i >= pasLabel)

                return (
                  <g
                    key={d.date}
                    onMouseEnter={() => setIndexSurvole(i)}
                  >
                    <rect
                      x={xCentre - pasX / 2}
                      y={MARGE_HAUT}
                      width={pasX}
                      height={hauteurTrace}
                      fill="transparent"
                    />
                    {estSurvole && (
                      <line
                        x1={xCentre}
                        x2={xCentre}
                        y1={MARGE_HAUT}
                        y2={coordY(0)}
                        className="curseur-survol"
                      />
                    )}
                    <rect
                      x={xBarre}
                      y={yBarre}
                      width={largeurBarre}
                      height={hBarre}
                      rx={Math.min(5, largeurBarre / 2)}
                      className={`barre ${classeBarre} ${estSurvole ? 'barre-survolee' : ''}`}
                    />
                    {montrerLabel && (
                      <text
                        x={xCentre}
                        y={HAUTEUR_SVG - 8}
                        textAnchor="middle"
                        className="axe-label"
                      >
                        {formatJourNumero(d.date)}
                      </text>
                    )}
                  </g>
                )
              })}

              {afficherEffectif && series.length > 1 && (
                <polyline
                  fill="none"
                  className="courbe-effectif"
                  points={pointsEffectif}
                />
              )}

              {afficherEffectif &&
                indexSurvole !== null &&
                series[indexSurvole] && (
                  <circle
                    cx={coordX(indexSurvole)}
                    cy={coordY(series[indexSurvole].effectifEstime)}
                    r={5}
                    className="point-effectif"
                  />
                )}
            </svg>
          </div>

          <div className="graphique-pied" aria-live="polite">
            {jourActif ? (
              <div className="info-jour-actif">
                <span className="info-jour-date">
                  {formatCourt(jourActif.date)} · {jourActif.jour}
                </span>
                <span>
                  <strong>{jourActif.repasPredits}</strong> repas à préparer
                  {jourActif.estOuvert
                    ? ` (fourchette ${Math.max(0, jourActif.repasPredits - MAE_MODELE_DEMO)}–${jourActif.repasPredits + MAE_MODELE_DEMO})`
                    : ' (fermé)'}
                </span>
                <span>
                  Effectif estimé : <strong>{jourActif.effectifEstime}</strong>
                </span>
              </div>
            ) : (
              <div className="graphique-legendes">
                <span className="legende-item">
                  <span className="pastille pastille-pic" /> Pic (≥ {SEUIL_PIC})
                </span>
                <span className="legende-item">
                  <span className="pastille pastille-normal" /> Service normal
                </span>
                <span className="legende-item">
                  <span className="pastille pastille-faible" /> Faible / week-end
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default GraphiquePrevisions
