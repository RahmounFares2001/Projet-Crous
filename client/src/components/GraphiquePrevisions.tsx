import { useState } from 'react'
import type { PrevisionJourComplet } from '../types/crous'
import { formatCourt, formatJourNumero } from '../utils/dates'
import './GraphiquePrevisions.css'

interface Props {
  donnees: PrevisionJourComplet[]
  titre?: string
  sousTitre?: string
  mae?: number | null
}

const HAUTEUR_SVG = 264
const LARGEUR_SVG = 760
const MARGE_HAUT = 18
const MARGE_BAS = 34
const MARGE_GAUCHE = 48
const MARGE_DROITE = 18

function courbeLisse(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}

function GraphiquePrevisions({
  donnees,
  titre = 'Évolution des prévisions',
  sousTitre = 'Volume de repas prévus et effectif campus estimé sur la période.',
  mae = null,
}: Props) {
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

  const largeurUtile = LARGEUR_SVG - MARGE_GAUCHE - MARGE_DROITE
  const hauteurTrace = HAUTEUR_SVG - MARGE_HAUT - MARGE_BAS
  const basY = MARGE_HAUT + hauteurTrace

  function coordY(valeur: number): number {
    return basY - (Math.max(0, valeur) / echelleY) * hauteurTrace
  }

  function coordX(idx: number): number {
    if (series.length <= 1) return MARGE_GAUCHE + largeurUtile / 2
    return MARGE_GAUCHE + (idx / (series.length - 1)) * largeurUtile
  }

  const ptsRepas = series.map((d, i) => ({ x: coordX(i), y: coordY(d.repasPredits) }))
  const ptsEffectif = series.map((d, i) => ({ x: coordX(i), y: coordY(d.effectifEstime) }))

  const cheminRepas = courbeLisse(ptsRepas)
  const cheminAire =
    ptsRepas.length >= 2
      ? `${cheminRepas} L ${ptsRepas[ptsRepas.length - 1].x.toFixed(1)} ${basY} L ${ptsRepas[0].x.toFixed(1)} ${basY} Z`
      : ''
  const cheminEffectif = courbeLisse(ptsEffectif)

  const graduations = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(echelleY * r))
  const pasEtiquette = Math.max(1, Math.ceil(series.length / 9))

  const actifIdx =
    indexSurvole !== null && series[indexSurvole] ? indexSurvole : null
  const jourActif = actifIdx !== null ? series[actifIdx] : null

  return (
    <section className="carte graphique-carte">
      <div className="graphique-entete">
        <div>
          <h2 className="carte-titre">{titre}</h2>
          <p className="carte-sous-titre">{sousTitre}</p>
        </div>

        <div className="graphique-legende-barre">
          <span className="legende-item">
            <i className="legende-dot legende-dot-accent" />
            Repas prévus
          </span>
          <button
            type="button"
            className={`legende-item legende-toggle ${afficherEffectif ? 'actif' : ''}`}
            onClick={() => setAfficherEffectif((v) => !v)}
          >
            <i className="legende-dot legende-dot-muted" />
            Effectif estimé
          </button>
        </div>
      </div>

      {series.length === 0 ? (
        <div className="graphique-vide">
          Aucun jour ne correspond aux filtres sélectionnés.
        </div>
      ) : (
        <>
          <div className="graphique-zone">
            <svg
              className="graphique-svg"
              viewBox={`0 0 ${LARGEUR_SVG} ${HAUTEUR_SVG}`}
              role="img"
              aria-label="Courbe des prévisions journalières de repas"
              onMouseLeave={() => setIndexSurvole(null)}
            >
              <defs>
                <linearGradient id="asilAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {graduations.map((g) => {
                const y = coordY(g)
                return (
                  <g key={g}>
                    <line
                      x1={MARGE_GAUCHE}
                      y1={y}
                      x2={LARGEUR_SVG - MARGE_DROITE}
                      y2={y}
                      className="graphique-grille"
                    />
                    <text
                      x={MARGE_GAUCHE - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="graphique-axe-y"
                    >
                      {g}
                    </text>
                  </g>
                )
              })}

              {cheminAire && <path d={cheminAire} fill="url(#asilAreaGrad)" />}

              {afficherEffectif && cheminEffectif && (
                <path
                  d={cheminEffectif}
                  fill="none"
                  className="graphique-courbe-effectif"
                />
              )}

              {cheminRepas && (
                <path
                  d={cheminRepas}
                  fill="none"
                  className="graphique-courbe-repas"
                />
              )}

              {actifIdx !== null && (
                <g className="graphique-curseur">
                  <line
                    x1={ptsRepas[actifIdx].x}
                    y1={MARGE_HAUT}
                    x2={ptsRepas[actifIdx].x}
                    y2={basY}
                    className="graphique-guide"
                  />
                  {afficherEffectif && (
                    <circle
                      cx={ptsEffectif[actifIdx].x}
                      cy={ptsEffectif[actifIdx].y}
                      r={4}
                      className="graphique-point-effectif"
                    />
                  )}
                  <circle
                    cx={ptsRepas[actifIdx].x}
                    cy={ptsRepas[actifIdx].y}
                    r={5.5}
                    className="graphique-point-repas"
                  />
                </g>
              )}

              {series.map((d, i) => {
                const x = coordX(i)
                const colW =
                  series.length > 1 ? largeurUtile / (series.length - 1) : largeurUtile
                const afficherLabel = i % pasEtiquette === 0 || i === series.length - 1
                return (
                  <g key={d.date}>
                    {afficherLabel && (
                      <text
                        x={x}
                        y={HAUTEUR_SVG - 10}
                        textAnchor="middle"
                        className="graphique-axe-x"
                      >
                        {formatJourNumero(d.date)}
                      </text>
                    )}
                    <rect
                      x={Math.max(MARGE_GAUCHE, x - colW / 2)}
                      y={MARGE_HAUT}
                      width={Math.max(10, colW)}
                      height={hauteurTrace}
                      fill="transparent"
                      className="graphique-hit"
                      onMouseEnter={() => setIndexSurvole(i)}
                    />
                  </g>
                )
              })}
            </svg>
          </div>

          <div className="graphique-detail-barre">
            {jourActif ? (
              <>
                <span className="detail-date">{formatCourt(jourActif.date)}</span>
                <span className="detail-sep">·</span>
                <strong className="detail-repas">
                  {jourActif.repasPredits.toLocaleString('fr-FR')} repas
                </strong>
                {mae !== null && (
                  <span className="detail-fourchette">
                    (± {mae} → {Math.max(0, jourActif.repasPredits - mae)}–
                    {jourActif.repasPredits + mae})
                  </span>
                )}
                <span className="detail-sep">·</span>
                <span className="detail-effectif">
                  Effectif estimé : {jourActif.effectifEstime.toLocaleString('fr-FR')}
                </span>
                {!jourActif.estOuvert && (
                  <span className="pill pill-muted">Fermé</span>
                )}
              </>
            ) : (
              <span className="detail-hint">
                Survolez la courbe pour inspecter le détail d’une journée.
              </span>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export default GraphiquePrevisions
