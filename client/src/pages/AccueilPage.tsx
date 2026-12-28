import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MODE_MOCK } from '../api/crousApi'
import EnTetePage from '../components/EnTetePage'
import GraphiquePrevisions from '../components/GraphiquePrevisions'
import {
  IconeAlerte,
  IconeCalendrier,
  IconeCible,
  IconeEclair,
  IconeExport,
  IconePlat,
  IconeRefresh,
} from '../components/Icones'
import KpiTuile from '../components/KpiTuile'
import { usePrevisions } from '../context/previsionsContext'
import type { PrevisionJourComplet } from '../types/crous'
import { aujourdhui, formatCourt, majuscule } from '../utils/dates'
import { calculerStats, nombreFr } from '../utils/stats'
import './PrevisionsPage.css'
import './AccueilPage.css'

type PeriodeVue = '14' | '30' | '60' | 'tout'

interface SegmentDonut {
  label: string
  valeur: number
  couleur: string
}

function construireDonut(jours: PrevisionJourComplet[]): SegmentDonut[] {
  let standards = 0
  let stages = 0
  let vacances = 0
  let ramadan = 0
  let fermes = 0

  for (const d of jours) {
    if (!d.estOuvert || d.isWeekend || d.isHoliday) {
      fermes++
    } else if (d.isRamadan) {
      ramadan++
    } else if (d.isUniversityVacation) {
      vacances++
    } else if (d.isM2Internship || d.isM1Internship || d.isL2Internship) {
      stages++
    } else {
      standards++
    }
  }

  return [
    { label: 'Cours standards', valeur: standards, couleur: '#8b5cf6' },
    { label: 'Périodes de stage', valeur: stages, couleur: '#34d399' },
    { label: 'Vacances univ.', valeur: vacances, couleur: '#fbbf24' },
    { label: 'Ramadan', valeur: ramadan, couleur: '#22d3ee' },
    { label: 'Fermés / Fériés', valeur: fermes, couleur: '#ec4899' },
  ].filter((s) => s.valeur > 0)
}

function exporterCsv(jours: PrevisionJourComplet[]) {
  const entete = 'Date;Jour;Nb_Cours;Effectif_Estime;Repas_Predits;Ouvert'
  const lignes = jours.map(
    (d) =>
      `${d.date};${d.jour};${d.nbCours};${d.effectifEstime};${d.repasPredits};${d.estOuvert ? 'Oui' : 'Non'}`,
  )
  const blob = new Blob([`\ufeff${[entete, ...lignes].join('\r\n')}`], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `previsions_crous_${aujourdhui()}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

const JOURS_OUVRES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']

function AccueilPage() {
  const { previsions, mae, chargement, actualisation, erreur, recharger } = usePrevisions()
  const [periode, setPeriode] = useState<PeriodeVue>('30')
  const aujourdhuiIso = aujourdhui()

  const futurs = useMemo(() => {
    const f = previsions.filter((d) => d.date >= aujourdhuiIso)
    return f.length > 0 ? f : previsions
  }, [previsions, aujourdhuiIso])

  const selection = useMemo(() => {
    if (periode === 'tout') return futurs
    return futurs.slice(0, Number(periode))
  }, [futurs, periode])

  const stats = useMemo(() => calculerStats(selection), [selection])
  const servicesOuverts = useMemo(
    () => selection.filter((d) => d.estOuvert),
    [selection],
  )
  const semaineOuverte = useMemo(() => servicesOuverts.slice(0, 5), [servicesOuverts])
  const totalSemaine = useMemo(
    () => semaineOuverte.reduce((acc, d) => acc + d.repasPredits, 0),
    [semaineOuverte],
  )
  const sparkRepas = useMemo(
    () => servicesOuverts.slice(0, 10).map((d) => d.repasPredits),
    [servicesOuverts],
  )
  const sparkSemaine = useMemo(
    () => semaineOuverte.map((d) => d.repasPredits),
    [semaineOuverte],
  )

  const segmentsDonut = useMemo(() => construireDonut(selection), [selection])
  const totalDonut = segmentsDonut.reduce((acc, s) => acc + s.valeur, 0)

  const prochainsServices = useMemo(
    () => selection.filter((d) => d.estOuvert).slice(0, 6),
    [selection],
  )

  const chargeParJour = useMemo(() => {
    const groupes = JOURS_OUVRES.map((nom) => {
      const match = selection.filter(
        (d) => d.estOuvert && d.jour.toLowerCase() === nom.toLowerCase(),
      )
      const moyenne =
        match.length > 0
          ? Math.round(match.reduce((s, d) => s + d.repasPredits, 0) / match.length)
          : 0
      return { nom, moyenne, nb: match.length }
    })
    const maxMoy = Math.max(1, ...groupes.map((g) => g.moyenne))
    return groupes.map((g) => ({ ...g, pct: Math.round((g.moyenne / maxMoy) * 100) }))
  }, [selection])

  const circonference = 2 * Math.PI * 52

  return (
    <div className="page-colonne">
      <EnTetePage
        titre="Vue analytique"
        sousTitre="Pilotez la préparation des repas, l’affluence campus et la charge hebdomadaire en un coup d’œil."
        actions={
          <>
            <select
              className="select-epure"
              aria-label="Période d’analyse"
              value={periode}
              onChange={(e) => setPeriode(e.target.value as PeriodeVue)}
            >
              <option value="14">14 prochains jours</option>
              <option value="30">30 prochains jours</option>
              <option value="60">60 prochains jours</option>
              <option value="tout">Toute l’année ({futurs.length} j)</option>
            </select>

            <button
              type="button"
              className="bouton-secondaire"
              onClick={() => exporterCsv(selection)}
              disabled={selection.length === 0}
            >
              <IconeExport taille={15} />
              Exporter
            </button>

            {!MODE_MOCK && (
              <button
                type="button"
                className="bouton"
                onClick={() => {
                  void recharger()
                }}
                disabled={actualisation || chargement}
              >
                <IconeRefresh taille={15} />
                {actualisation ? 'Actualisation…' : 'Actualiser'}
              </button>
            )}
          </>
        }
      />

      {erreur && (
        <div className="bandeau-api-erreur" role="alert">
          Impossible de charger les prédictions depuis le serveur ({erreur}).
        </div>
      )}

      {chargement && (
        <p className="carte-sous-titre">Chargement des prédictions LightGBM…</p>
      )}

      {!chargement && selection.length === 0 && !erreur && (
        <div className="carte accueil-vide">
          <h2 className="carte-titre">Aucune prédiction disponible</h2>
          <p className="carte-sous-titre">
            La synchronisation initiale du modèle LightGBM est en cours ou aucune donnée n’est encore importée.
          </p>
          <Link to="/modele" className="bouton">
            Voir le statut du modèle IA
          </Link>
        </div>
      )}

      {selection.length > 0 && (
        <>
          {/* Row 1 : 4 Asil KPI Cards */}
          <section className="grille-kpi grille-kpi-4" aria-label="Indicateurs principaux">
            <KpiTuile
              ton="hero"
              rang={0}
              label="Prochain service"
              valeur={stats.prochainService ? nombreFr(stats.prochainService.repasPredits) : '—'}
              badge={mae !== null ? `± ${mae}` : undefined}
              badgeTon="green"
              sous={
                stats.prochainService
                  ? majuscule(formatCourt(stats.prochainService.date))
                  : 'Aucun service ouvert'
              }
              icone={<IconeEclair taille={18} />}
              sparkline={sparkRepas}
            />

            <KpiTuile
              ton="info"
              rang={1}
              label="Total à préparer"
              valeur={nombreFr(stats.totalRepas)}
              badge={`${stats.joursOuverts} j`}
              badgeTon="green"
              sous="services ouverts"
              icone={<IconeCalendrier taille={18} />}
              sparkline={sparkRepas}
            />

            <KpiTuile
              ton="ok"
              rang={2}
              label="5 prochains services"
              valeur={nombreFr(totalSemaine)}
              badge={`${semaineOuverte.length} j`}
              badgeTon="green"
              sous={
                semaineOuverte.length > 0
                  ? `${formatCourt(semaineOuverte[0].date)} → ${formatCourt(semaineOuverte[semaineOuverte.length - 1].date)}`
                  : 'Aucun service ouvert'
              }
              icone={<IconePlat taille={18} />}
              sparkline={sparkSemaine}
            />

            <KpiTuile
              ton="alerte"
              rang={3}
              label="Pic d’affluence"
              valeur={stats.pic ? nombreFr(stats.pic.repasPredits) : '—'}
              badge={stats.pic ? `Moy. ${stats.moyenneRepas}` : undefined}
              badgeTon="amber"
              sous={stats.pic ? majuscule(formatCourt(stats.pic.date)) : 'Aucun pic'}
              icone={<IconeAlerte taille={18} />}
              sparkline={sparkRepas}
            />
          </section>

          {/* Row 2 : Area Chart (2fr) + Donut Chart (1fr) — Exact Asil Screenshots #1 & #2 */}
          <section className="accueil-grille-charts">
            <GraphiquePrevisions
              donnees={selection}
              titre="Prévisions des repas"
              sousTitre="Repas à préparer et effectif étudiant estimé sur la période sélectionnée."
              mae={mae}
            />

            <section className="carte donut-carte">
              <div>
                <h2 className="carte-titre">Répartition des jours</h2>
                <p className="carte-sous-titre">Contexte universitaire sur la période.</p>
              </div>

              <div className="donut-corps">
                <div className="donut-svg-wrap">
                  <svg viewBox="0 0 140 140" className="donut-svg" aria-hidden="true">
                    <circle
                      cx="70"
                      cy="70"
                      r="52"
                      fill="none"
                      stroke="#232334"
                      strokeWidth="16"
                    />
                    {segmentsDonut.reduce<{ el: React.ReactNode[]; offset: number }>(
                      (acc, seg) => {
                        const frac = totalDonut > 0 ? seg.valeur / totalDonut : 0
                        const len = frac * circonference
                        acc.el.push(
                          <circle
                            key={seg.label}
                            cx="70"
                            cy="70"
                            r="52"
                            fill="none"
                            stroke={seg.couleur}
                            strokeWidth="16"
                            strokeDasharray={`${Math.max(0, len - 2)} ${circonference}`}
                            strokeDashoffset={-acc.offset}
                            transform="rotate(-90 70 70)"
                          />,
                        )
                        acc.offset += len
                        return acc
                      },
                      { el: [], offset: 0 },
                    ).el}
                  </svg>
                  <div className="donut-centre">
                    <strong>{totalDonut}</strong>
                    <span>Jours</span>
                  </div>
                </div>

                <ul className="donut-legende">
                  {segmentsDonut.map((seg) => (
                    <li key={seg.label}>
                      <span className="donut-legende-nom">
                        <i style={{ background: seg.couleur }} />
                        {seg.label}
                      </span>
                      <strong>{seg.valeur}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </section>

          {/* Row 3 : Prochains services Table (1.45fr) + Charge par jour Funnel (1fr) — Screenshot #3 */}
          <section className="accueil-grille-bas">
            <section className="carte">
              <div className="carte-entete-ligne">
                <div>
                  <h2 className="carte-titre">Prochains services à préparer</h2>
                  <p className="carte-sous-titre">
                    Quantités recommandées pour les prochains jours d’ouverture.
                  </p>
                </div>
                <Link to="/previsions" className="lien-discret">
                  Tout voir
                </Link>
              </div>

              <div className="asil-table-wrap">
                <table className="asil-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="num">Cours</th>
                      <th className="num">Effectif</th>
                      <th className="num">Repas prévus</th>
                      <th className="num">Charge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prochainsServices.map((d) => {
                      const ecartMoy =
                        stats.moyenneRepas > 0
                          ? Math.round(((d.repasPredits - stats.moyenneRepas) / stats.moyenneRepas) * 100)
                          : 0
                      const estHaut = ecartMoy >= 0
                      return (
                        <tr key={d.date}>
                          <td className="td-fort">{majuscule(formatCourt(d.date))}</td>
                          <td className="num">{d.nbCours}</td>
                          <td className="num">{nombreFr(d.effectifEstime)}</td>
                          <td className="num td-fort">{nombreFr(d.repasPredits)}</td>
                          <td className="num">
                            <span className={`pill ${estHaut ? 'pill-green' : 'pill-red'}`}>
                              {estHaut ? '↗' : '↘'} {Math.abs(ecartMoy)}%
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="carte">
              <div className="carte-entete-ligne">
                <div>
                  <h2 className="carte-titre">Affluence par jour</h2>
                  <p className="carte-sous-titre">
                    Moyenne de repas prévus du lundi au vendredi.
                  </p>
                </div>
                <span className="icone-discret">
                  <IconeCible taille={17} />
                </span>
              </div>

              <div className="funnel-liste">
                {chargeParJour.map((j) => (
                  <div key={j.nom} className="funnel-item">
                    <div className="funnel-entete">
                      <span className="funnel-nom">{j.nom}</span>
                      <span className="funnel-val">
                        {nombreFr(j.moyenne)} repas · {j.pct}%
                      </span>
                    </div>
                    <div className="funnel-piste">
                      <div
                        className="funnel-rempli"
                        style={{ width: `${Math.max(4, j.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </section>
        </>
      )}
    </div>
  )
}

export default AccueilPage
