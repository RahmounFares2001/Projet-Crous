import { useMemo, useState } from 'react'
import EnTetePage from '../components/EnTetePage'
import { IconeChevron, IconeChevronDroite } from '../components/Icones'
import KpiTuile from '../components/KpiTuile'
import { usePrevisions } from '../context/previsionsContext'
import type { PrevisionJourComplet } from '../types/crous'
import { formatLong, majuscule } from '../utils/dates'
import { calculerStats, etiquettesJour, nombreFr } from '../utils/stats'
import './PrevisionsPage.css'
import './CalendrierPage.css'

const JOURS_ENTETE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

function libelleMois(cle: string): string {
  const [annee, mois] = cle.split('-').map(Number)
  return majuscule(
    new Date(annee, mois - 1, 1).toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric',
    }),
  )
}

function CalendrierPage() {
  const { previsions, chargement } = usePrevisions()
  const [moisChoisi, setMoisChoisi] = useState<string | null>(null)
  const [jourChoisi, setJourChoisi] = useState<string | null>(null)

  const parDate = useMemo(() => {
    const m = new Map<string, PrevisionJourComplet>()
    for (const d of previsions) m.set(d.date, d)
    return m
  }, [previsions])

  const moisDispo = useMemo(
    () => Array.from(new Set(previsions.map((d) => d.date.slice(0, 7)))),
    [previsions],
  )

  const mois = moisChoisi && moisDispo.includes(moisChoisi) ? moisChoisi : (moisDispo[0] ?? null)

  const { cellules, jours, maxRepas } = useMemo(() => {
    if (!mois) return { cellules: [] as (string | null)[], jours: [] as PrevisionJourComplet[], maxRepas: 1 }
    const [annee, m] = mois.split('-').map(Number)
    const nbJours = new Date(annee, m, 0).getDate()
    const decalage = (new Date(annee, m - 1, 1).getDay() + 6) % 7
    const cells: (string | null)[] = Array(decalage).fill(null)
    for (let j = 1; j <= nbJours; j++) {
      cells.push(`${mois}-${String(j).padStart(2, '0')}`)
    }
    const liste = cells
      .map((iso) => (iso ? parDate.get(iso) : undefined))
      .filter((d): d is PrevisionJourComplet => d !== undefined)
    return {
      cellules: cells,
      jours: liste,
      maxRepas: Math.max(1, ...liste.map((d) => d.repasPredits)),
    }
  }, [mois, parDate])

  const stats = useMemo(() => calculerStats(jours), [jours])
  const detail = jourChoisi ? (parDate.get(jourChoisi) ?? null) : null
  const idx = mois ? moisDispo.indexOf(mois) : -1

  return (
    <div className="page-colonne">
      <EnTetePage
        surtitre="Calendrier"
        titre="Vue mensuelle"
        sousTitre="Repérez d’un coup d’œil les journées chargées, les fermetures et les périodes de stage."
      />

      {chargement && <p className="page-sous-titre">Chargement du calendrier…</p>}

      {!chargement && !mois && (
        <div className="carte">
          <p className="page-sous-titre">Aucune prédiction à afficher pour le moment.</p>
        </div>
      )}

      {mois && (
        <>
          <div className="grille-kpi grille-kpi-3">
            <KpiTuile
              rang={0}
              ton="hero"
              label={`Total · ${libelleMois(mois)}`}
              valeur={nombreFr(stats.totalRepas)}
              sous={`${stats.joursOuverts} jours ouverts`}
            />
            <KpiTuile
              rang={1}
              label="Moyenne par service"
              valeur={nombreFr(stats.moyenneRepas)}
              sous={stats.pic ? `Pic : ${nombreFr(stats.pic.repasPredits)}` : '—'}
            />
            <KpiTuile
              rang={2}
              label="Jours fermés / spéciaux"
              valeur={`${stats.joursFermes} / ${stats.joursSpeciaux}`}
              sous="week-ends, fériés, vacances…"
              ton="alerte"
            />
          </div>

          <div className="calendrier-disposition">
            <section className="carte calendrier-carte">
              <div className="calendrier-nav">
                <button
                  type="button"
                  className="bouton-secondaire calendrier-fleche"
                  onClick={() => setMoisChoisi(moisDispo[idx - 1])}
                  disabled={idx <= 0}
                  aria-label="Mois précédent"
                >
                  <IconeChevron taille={18} />
                </button>
                <h2 className="calendrier-mois">{libelleMois(mois)}</h2>
                <button
                  type="button"
                  className="bouton-secondaire calendrier-fleche"
                  onClick={() => setMoisChoisi(moisDispo[idx + 1])}
                  disabled={idx >= moisDispo.length - 1}
                  aria-label="Mois suivant"
                >
                  <IconeChevronDroite taille={18} />
                </button>
              </div>

              <div className="calendrier-grille" role="grid">
                {JOURS_ENTETE.map((j) => (
                  <span key={j} className="calendrier-entete" role="columnheader">{j}</span>
                ))}
                {cellules.map((iso, i) => {
                  if (!iso) return <span key={`vide-${i}`} className="cellule-vide" />
                  const d = parDate.get(iso)
                  const intensite = d && d.estOuvert ? 0.12 + (d.repasPredits / maxRepas) * 0.78 : 0
                  const tags = d ? etiquettesJour(d) : []
                  return (
                    <button
                      key={iso}
                      type="button"
                      role="gridcell"
                      disabled={!d}
                      onClick={() => setJourChoisi(iso)}
                      className={[
                        'cellule',
                        d?.estOuvert ? 'cellule-ouverte' : 'cellule-fermee',
                        intensite > 0.55 ? 'cellule-forte' : '',
                        jourChoisi === iso ? 'cellule-choisie' : '',
                      ].join(' ')}
                      style={{ ['--i' as string]: intensite }}
                      title={d ? `${d.repasPredits} repas prévus` : 'Hors période de prévision'}
                    >
                      <span className="cellule-numero">{Number(iso.slice(8, 10))}</span>
                      {d?.estOuvert && <span className="cellule-repas">{d.repasPredits}</span>}
                      {tags.length > 0 && (
                        <span className="cellule-points">
                          {tags.slice(0, 3).map((t) => (
                            <i key={t.label} className={`point point-${t.ton}`} />
                          ))}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="calendrier-legende">
                <span><i className="point point-ferie" /> Férié</span>
                <span><i className="point point-vacances" /> Vacances</span>
                <span><i className="point point-ramadan" /> Ramadan</span>
                <span><i className="point point-stage" /> Stage</span>
                <span><i className="point point-weekend" /> Week-end</span>
              </div>
            </section>

            <aside className="carte calendrier-detail">
              {detail ? (
                <>
                  <span className="entete-page-surtitre">Jour sélectionné</span>
                  <h2 className="carte-titre">{majuscule(formatLong(detail.date))}</h2>
                  <p className="calendrier-gros">
                    {detail.estOuvert ? nombreFr(detail.repasPredits) : 'Fermé'}
                    {detail.estOuvert && <small> repas à préparer</small>}
                  </p>
                  <dl className="calendrier-liste">
                    <div><dt>Effectif estimé</dt><dd>{nombreFr(detail.effectifEstime)}</dd></div>
                    <div><dt>Effectif PRONOTE</dt><dd>{nombreFr(detail.effectifPronote)}</dd></div>
                    <div><dt>Créneaux de cours</dt><dd>{detail.nbCours}</dd></div>
                  </dl>
                  <div className="liste-etiquettes">
                    {etiquettesJour(detail).length === 0 ? (
                      <span className="etiquette etiquette-weekend">Jour standard</span>
                    ) : (
                      etiquettesJour(detail).map((e) => (
                        <span key={e.label} className={`etiquette etiquette-${e.ton}`}>{e.label}</span>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <>
                  <h2 className="carte-titre">Détail du jour</h2>
                  <p className="page-sous-titre">
                    Cliquez sur une journée du calendrier pour voir les repas prévus, l’effectif et le contexte.
                  </p>
                </>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

export default CalendrierPage
