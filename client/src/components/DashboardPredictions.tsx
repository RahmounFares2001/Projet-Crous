import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  chargerPrevisions,
  chargerStatutSync,
  MODE_MOCK,
  type PredictionRunInfo,
  type SyncStatusInfo,
} from '../api/crousApi'
import type { FiltresPrevision, PrevisionJourComplet } from '../types/crous'
import {
  DATE_MAX_PREVISION,
  DATE_MIN_PREVISION,
  MAE_MODELE_DEMO,
  PREVISIONS_DEMO,
} from '../data/mockPredictions'
import { ajouterJours, aujourdhui, depuisIso, formatCourt } from '../utils/dates'
import FiltresPrevisions from './FiltresPrevisions'
import GraphiquePrevisions from './GraphiquePrevisions'
import TableauPrevisions from './TableauPrevisions'
import './DashboardPredictions.css'

function creerFiltresParDefaut(dateMin: string, dateMax: string): FiltresPrevision {
  const fin30 = ajouterJours(dateMin, 29)
  return {
    horizon: '30',
    dateDebut: dateMin,
    dateFin: fin30 > dateMax ? dateMax : fin30,
    joursSemaine: [],
    ouverture: 'tous',
    contextes: [],
    recherche: '',
    tri: 'date-asc',
  }
}

function correspondContexte(d: PrevisionJourComplet, filtres: FiltresPrevision): boolean {
  for (const ctx of filtres.contextes) {
    if (ctx === 'vacances' && !d.isUniversityVacation) return false
    if (ctx === 'weekend' && !d.isWeekend) return false
    if (ctx === 'ramadan' && !d.isRamadan) return false
    if (ctx === 'ferie' && !d.isHoliday) return false
    if (ctx === 'stage' && !d.isM2Internship && !d.isM1Internship && !d.isL2Internship) {
      return false
    }
    if (ctx === 'pic' && d.repasPredits < 700) return false
  }
  return true
}

function DashboardPredictions() {
  const [previsions, setPrevisions] = useState<PrevisionJourComplet[]>(
    MODE_MOCK ? PREVISIONS_DEMO : [],
  )
  const [mae, setMae] = useState<number>(MAE_MODELE_DEMO)
  const [runInfo, setRunInfo] = useState<PredictionRunInfo | null>(null)
  const [syncStatus, setSyncStatus] = useState<SyncStatusInfo | null>(null)
  const [chargement, setChargement] = useState<boolean>(!MODE_MOCK)
  const [actualisation, setActualisation] = useState<boolean>(false)
  const [erreurApi, setErreurApi] = useState<string | null>(null)

  const dateMin = useMemo(
    () => (previsions.length > 0 ? previsions[0].date : MODE_MOCK ? DATE_MIN_PREVISION : aujourdhui()),
    [previsions],
  )
  const dateMax = useMemo(
    () =>
      previsions.length > 0
        ? previsions[previsions.length - 1].date
        : MODE_MOCK
          ? DATE_MAX_PREVISION
          : ajouterJours(aujourdhui(), 29),
    [previsions],
  )

  const [filtres, setFiltres] = useState<FiltresPrevision>(() =>
    creerFiltresParDefaut(
      MODE_MOCK ? DATE_MIN_PREVISION : aujourdhui(),
      MODE_MOCK ? DATE_MAX_PREVISION : ajouterJours(aujourdhui(), 29),
    ),
  )

  const actualiserDonnees = useCallback(async () => {
    if (MODE_MOCK) return
    setActualisation(true)
    try {
      const [res, status] = await Promise.all([
        chargerPrevisions(),
        chargerStatutSync().catch(() => null),
      ])
      setPrevisions(res.previsions)
      setMae(res.mae)
      setRunInfo(res.run)
      if (status) setSyncStatus(status)
      setErreurApi(null)
    } catch (err) {
      setErreurApi(err instanceof Error ? err.message : 'Serveur indisponible')
    } finally {
      setActualisation(false)
    }
  }, [])

  useEffect(() => {
    if (MODE_MOCK) return
    let actif = true
    Promise.all([
      chargerPrevisions(),
      chargerStatutSync().catch(() => null),
    ])
      .then(([res, status]) => {
        if (!actif) return
        setPrevisions(res.previsions)
        setMae(res.mae)
        setRunInfo(res.run)
        if (status) setSyncStatus(status)
        if (res.previsions.length > 0) {
          const min = res.previsions[0].date
          const max = res.previsions[res.previsions.length - 1].date
          setFiltres(creerFiltresParDefaut(min, max))
        }
        setErreurApi(null)
      })
      .catch((err) => {
        if (!actif) return
        setErreurApi(err instanceof Error ? err.message : 'Serveur indisponible')
      })
      .finally(() => {
        if (actif) setChargement(false)
      })
    return () => {
      actif = false
    }
  }, [])

  const donneesFiltrees = useMemo(() => {
    const q = filtres.recherche.trim().toLowerCase()

    const liste = previsions.filter((d) => {
      if (filtres.dateDebut && d.date < filtres.dateDebut) return false
      if (filtres.dateFin && d.date > filtres.dateFin) return false

      if (filtres.joursSemaine.length > 0) {
        const jsDay = depuisIso(d.date).getDay()
        if (!filtres.joursSemaine.includes(jsDay)) return false
      }

      if (filtres.ouverture === 'ouverts' && !d.estOuvert) return false
      if (filtres.ouverture === 'fermes' && d.estOuvert) return false

      if (!correspondContexte(d, filtres)) return false

      if (q) {
        const dateAffichee = formatCourt(d.date).toLowerCase()
        const match =
          d.date.includes(q) ||
          d.jour.toLowerCase().includes(q) ||
          dateAffichee.includes(q)
        if (!match) return false
      }

      return true
    })

    return [...liste].sort((a, b) => {
      if (filtres.tri === 'date-desc') return b.date.localeCompare(a.date)
      if (filtres.tri === 'repas-desc') return b.repasPredits - a.repasPredits
      if (filtres.tri === 'effectif-desc') return b.effectifEstime - a.effectifEstime
      return a.date.localeCompare(b.date)
    })
  }, [filtres, previsions])

  const stats = useMemo(() => {
    const ouvertsChrono = [...donneesFiltrees]
      .filter((d) => d.estOuvert)
      .sort((a, b) => a.date.localeCompare(b.date))

    const prochainService = ouvertsChrono[0] ?? null
    const totalRepas = donneesFiltrees.reduce((acc, d) => acc + d.repasPredits, 0)
    const totalCours = donneesFiltrees.reduce((acc, d) => acc + d.nbCours, 0)
    const moyenneRepas =
      ouvertsChrono.length > 0 ? Math.round(totalRepas / ouvertsChrono.length) : 0
    const moyenneEffectif =
      ouvertsChrono.length > 0
        ? Math.round(
            ouvertsChrono.reduce((acc, d) => acc + d.effectifEstime, 0) /
              ouvertsChrono.length,
          )
        : 0

    const minRepas =
      ouvertsChrono.length > 0
        ? Math.min(...ouvertsChrono.map((d) => d.repasPredits))
        : 0

    const pic =
      ouvertsChrono.length > 0
        ? ouvertsChrono.reduce((best, cur) =>
            cur.repasPredits > best.repasPredits ? cur : best,
          )
        : null

    const nbJoursSpeciaux = donneesFiltrees.filter(
      (d) =>
        d.isUniversityVacation ||
        d.isRamadan ||
        d.isHoliday ||
        d.isWeekend ||
        d.isM2Internship ||
        d.isM1Internship ||
        d.isL2Internship,
    ).length

    return {
      prochainService,
      totalRepas,
      totalCours,
      moyenneRepas,
      moyenneEffectif,
      minRepas,
      joursOuvertsCount: ouvertsChrono.length,
      pic,
      nbJoursSpeciaux,
    }
  }, [donneesFiltrees])

  const prochainMin = stats.prochainService
    ? Math.max(0, stats.prochainService.repasPredits - mae)
    : 0
  const prochainMax = stats.prochainService
    ? stats.prochainService.repasPredits + mae
    : 0

  return (
    <div className="dashboard-contenu">
      {erreurApi && (
        <div className="bandeau-api-erreur" role="alert">
          Impossible de charger les prédictions depuis le serveur ({erreurApi}).
        </div>
      )}
      <div className="dashboard-en-tete">
        <div>
          <h1 className="dashboard-titre">Repas à préparer · Jours suivants</h1>
          <p className="dashboard-sous-titre">
            Planification des quantités à préparer pour les prochains jours · Campus du Pelvoux
          </p>
        </div>

        <div className="dashboard-en-tete-actions">
          <span className="dashboard-pill-horizon">
            {chargement
              ? 'Chargement des prédictions…'
              : `${formatCourt(dateMin)} → ${formatCourt(dateMax)} · ± ${mae} repas/j${runInfo ? ` · ${runInfo.modelName} (${runInfo.trainRows} j)` : ''}`}
          </span>

          {syncStatus && (
            <span
              className={`dashboard-pill-sync ${syncStatus.isRunning ? 'sync-en-cours' : syncStatus.lastStatus === 'error' ? 'sync-erreur' : ''}`}
              title={`Planification : ${syncStatus.cronSchedule}`}
            >
              {syncStatus.isRunning
                ? 'Synchro IA en cours…'
                : syncStatus.lastStatus === 'error'
                  ? 'Erreur dernière synchro'
                  : 'Cron hebdo · Dim. 03h00'}
            </span>
          )}

          {!MODE_MOCK && (
            <button
              type="button"
              className="bouton-secondaire"
              onClick={() => {
                void actualiserDonnees()
              }}
              disabled={actualisation || chargement}
            >
              {actualisation ? 'Actualisation…' : 'Actualiser'}
            </button>
          )}
        </div>
      </div>

      <section className="kpi-grille" aria-label="Indicateurs clés de préparation">
        <article className="kpi-hero">
          <span className="kpi-hero-label">À préparer · Prochain service</span>
          <strong className="kpi-hero-valeur">
            {stats.prochainService
              ? stats.prochainService.repasPredits.toLocaleString('fr-FR')
              : '—'}
          </strong>
          <p className="kpi-hero-sous">
            {stats.prochainService
              ? `${formatCourt(stats.prochainService.date)} · fourchette ${prochainMin}–${prochainMax}`
              : 'Aucun service ouvert'}
          </p>
        </article>

        <article className="carte kpi-bloc">
          <span className="kpi-bloc-label">Total à préparer (sélection)</span>
          <strong className="kpi-bloc-valeur">
            {stats.totalRepas.toLocaleString('fr-FR')}
          </strong>
          <p className="kpi-bloc-sous">
            sur {stats.joursOuvertsCount} jour{stats.joursOuvertsCount > 1 ? 's' : ''} ouvert{stats.joursOuvertsCount > 1 ? 's' : ''}
          </p>
        </article>

        <article className="carte kpi-bloc">
          <span className="kpi-bloc-label">Moyenne par service</span>
          <strong className="kpi-bloc-valeur">
            {stats.moyenneRepas.toLocaleString('fr-FR')}
          </strong>
          <p className="kpi-bloc-sous">
            {stats.pic
              ? `Étendue : ${stats.minRepas} – ${stats.pic.repasPredits.toLocaleString('fr-FR')} repas`
              : 'Aucune donnée'}
          </p>
        </article>

        <article className="carte kpi-bloc">
          <span className="kpi-bloc-label">Pic à préparer</span>
          <strong className="kpi-bloc-valeur">
            {stats.pic ? stats.pic.repasPredits.toLocaleString('fr-FR') : '—'}
          </strong>
          <p className="kpi-bloc-sous">
            {stats.pic
              ? `${formatCourt(stats.pic.date)} (${stats.pic.jour})`
              : 'Aucun pic'}
          </p>
        </article>

        <article className="carte kpi-bloc">
          <span className="kpi-bloc-label">Effectif campus moyen</span>
          <strong className="kpi-bloc-valeur">
            {stats.moyenneEffectif.toLocaleString('fr-FR')}
          </strong>
          <p className="kpi-bloc-sous">
            {stats.totalCours.toLocaleString('fr-FR')} créneaux PRONOTE cumulés
          </p>
        </article>

        <article className="carte kpi-bloc">
          <span className="kpi-bloc-label">Jours ouverts / filtrés</span>
          <strong className="kpi-bloc-valeur">
            {stats.joursOuvertsCount} / {donneesFiltrees.length}
          </strong>
          <p className="kpi-bloc-sous">
            {stats.nbJoursSpeciaux} jour{stats.nbJoursSpeciaux > 1 ? 's' : ''} avec facteur spécial
          </p>
        </article>
      </section>

      <FiltresPrevisions
        filtres={filtres}
        dateMin={dateMin}
        dateMax={dateMax}
        nbResultats={donneesFiltrees.length}
        onChangerFiltres={setFiltres}
        onReinitialiser={() => setFiltres(creerFiltresParDefaut(dateMin, dateMax))}
      />

      <GraphiquePrevisions donnees={donneesFiltrees} />

      <TableauPrevisions
        donnees={donneesFiltrees}
        onReinitialiserFiltres={() => setFiltres(creerFiltresParDefaut(dateMin, dateMax))}
      />
    </div>
  )
}

export default DashboardPredictions
