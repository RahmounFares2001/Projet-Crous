import { useMemo, useState } from 'react'
import { MODE_MOCK } from '../api/crousApi'
import EnTetePage from '../components/EnTetePage'
import FiltresPrevisions from '../components/FiltresPrevisions'
import GraphiquePrevisions from '../components/GraphiquePrevisions'
import {
  IconeAlerte,
  IconeCalendrier,
  IconeCible,
  IconeEclair,
  IconeRefresh,
} from '../components/Icones'
import KpiTuile from '../components/KpiTuile'
import TableauPrevisions from '../components/TableauPrevisions'
import { usePrevisions } from '../context/previsionsContext'
import type { FiltresPrevision, PrevisionJourComplet } from '../types/crous'
import { ajouterJours, depuisIso, formatCourt } from '../utils/dates'
import { calculerStats, nombreFr } from '../utils/stats'
import '../components/DashboardPredictions.css'
import './PrevisionsPage.css'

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

function PrevisionsPage() {
  const { previsions, mae, run, sync, dateMin, dateMax, chargement, actualisation, erreur, recharger } =
    usePrevisions()

  const [filtresPerso, setFiltresPerso] = useState<FiltresPrevision | null>(null)
  const filtres = filtresPerso ?? creerFiltresParDefaut(dateMin, dateMax)
  const reinitialiser = () => setFiltresPerso(null)

  const donneesFiltrees = useMemo(() => {
    const q = filtres.recherche.trim().toLowerCase()

    const liste = previsions.filter((d) => {
      if (filtres.dateDebut && d.date < filtres.dateDebut) return false
      if (filtres.dateFin && d.date > filtres.dateFin) return false

      if (filtres.joursSemaine.length > 0) {
        if (!filtres.joursSemaine.includes(depuisIso(d.date).getDay())) return false
      }

      if (filtres.ouverture === 'ouverts' && !d.estOuvert) return false
      if (filtres.ouverture === 'fermes' && d.estOuvert) return false
      if (!correspondContexte(d, filtres)) return false

      if (q) {
        const dateAffichee = formatCourt(d.date).toLowerCase()
        const match =
          d.date.includes(q) || d.jour.toLowerCase().includes(q) || dateAffichee.includes(q)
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

  const stats = useMemo(() => calculerStats(donneesFiltrees), [donneesFiltrees])
  const spark = useMemo(
    () => donneesFiltrees.filter((d) => d.estOuvert).slice(0, 10).map((d) => d.repasPredits),
    [donneesFiltrees],
  )

  const prochain = stats.prochainService

  return (
    <div className="page-colonne">
      <EnTetePage
        titre="Prévisions des repas"
        sousTitre="Filtrez par période, jour ou contexte universitaire et consultez le détail jour par jour."
        actions={
          <>
            {sync && (
              <span
                className={`pill ${sync.isRunning ? 'pill-violet' : sync.lastStatus === 'error' ? 'pill-red' : 'pill-muted'}`}
                title="Synchronisation automatique chaque dimanche à 03h00 (heure de Paris)"
              >
                {sync.isRunning
                  ? 'Synchro IA en cours…'
                  : sync.lastStatus === 'error'
                    ? 'Erreur dernière synchro'
                    : 'Cron auto · dim. 03h00'}
              </span>
            )}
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

      <section className="grille-kpi grille-kpi-4" aria-label="Indicateurs de la sélection">
        <KpiTuile
          ton="hero"
          rang={0}
          label="Prochain service"
          valeur={prochain ? nombreFr(prochain.repasPredits) : '—'}
          badge={mae !== null ? `± ${mae}` : undefined}
          badgeTon="green"
          sous={prochain ? formatCourt(prochain.date) : 'Aucun service'}
          icone={<IconeEclair taille={18} />}
          sparkline={spark}
        />
        <KpiTuile
          ton="info"
          rang={1}
          label="Total sélection"
          valeur={nombreFr(stats.totalRepas)}
          badge={`${stats.joursOuverts} j`}
          badgeTon="blue"
          sous={`sur ${donneesFiltrees.length} jours filtrés`}
          icone={<IconeCalendrier taille={18} />}
          sparkline={spark}
        />
        <KpiTuile
          ton="ok"
          rang={2}
          label="Moyenne / service"
          valeur={nombreFr(stats.moyenneRepas)}
          badge={stats.joursOuverts > 0 ? `Min ${nombreFr(stats.minRepas)}` : undefined}
          badgeTon="green"
          sous={
            stats.pic
              ? `Étendue ${nombreFr(stats.minRepas)}–${nombreFr(stats.pic.repasPredits)} repas`
              : 'Aucun service ouvert'
          }
          icone={<IconeCible taille={18} />}
          sparkline={spark}
        />
        <KpiTuile
          ton="alerte"
          rang={3}
          label="Pic d’affluence"
          valeur={stats.pic ? nombreFr(stats.pic.repasPredits) : '—'}
          badge={run ? run.modelName : undefined}
          badgeTon="amber"
          sous={stats.pic ? `${formatCourt(stats.pic.date)} (${stats.pic.jour})` : 'Aucun pic'}
          icone={<IconeAlerte taille={18} />}
          sparkline={spark}
        />
      </section>

      <FiltresPrevisions
        filtres={filtres}
        dateMin={dateMin}
        dateMax={dateMax}
        nbResultats={donneesFiltrees.length}
        onChangerFiltres={setFiltresPerso}
        onReinitialiser={reinitialiser}
      />

      <GraphiquePrevisions
        donnees={donneesFiltrees}
        titre="Courbe des repas à préparer"
        sousTitre="Repas prévus vs effectif étudiant estimé sur la période filtrée."
        mae={mae}
      />

      <TableauPrevisions donnees={donneesFiltrees} onReinitialiserFiltres={reinitialiser} />
    </div>
  )
}

export default PrevisionsPage
