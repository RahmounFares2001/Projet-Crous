import { useEffect, useMemo, useState } from 'react'
import {
  chargerRuns,
  MODE_MOCK,
  type PredictionRunSummary,
} from '../api/crousApi'
import EnTetePage from '../components/EnTetePage'
import {
  IconeCible,
  IconeEclair,
  IconeHorloge,
  IconeModele,
  IconeRefresh,
} from '../components/Icones'
import KpiTuile from '../components/KpiTuile'
import { usePrevisions } from '../context/previsionsContext'
import { formatCourt } from '../utils/dates'
import { nombreFr } from '../utils/stats'
import './PrevisionsPage.css'
import './ModelePage.css'

const FACTEURS = [
  { titre: 'Emploi du temps PRONOTE', texte: 'Effectifs et nombre de créneaux de cours par jour.' },
  { titre: 'Calendrier', texte: 'Jours fériés, week-ends et vacances universitaires (zone C).' },
  { titre: 'Périodes de stage', texte: 'Stages L2, M1 et M2 qui vident le campus.' },
  { titre: 'Ramadan', texte: 'Variation de fréquentation pendant le mois de jeûne.' },
]

function dateHeure(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
}

function formaterPlanification(cron?: string): string {
  if (!cron) return 'Chaque dimanche à 03h00'
  if (cron.startsWith('0 3 * * 0')) return 'Chaque dimanche à 03h00 (heure de Paris)'
  return cron
}

function ModelePage() {
  const { run, sync, comparaison, actualisation, recharger } = usePrevisions()
  const [runs, setRuns] = useState<PredictionRunSummary[]>([])
  const [chargement, setChargement] = useState<boolean>(!MODE_MOCK)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    if (MODE_MOCK) return
    let actif = true
    chargerRuns()
      .then((r) => {
        if (!actif) return
        setRuns(r)
        setErreur(null)
      })
      .catch((err: unknown) => {
        if (!actif) return
        setErreur(err instanceof Error ? err.message : 'Impossible de charger les données du modèle')
      })
      .finally(() => {
        if (actif) setChargement(false)
      })
    return () => {
      actif = false
    }
  }, [])

  const rmseReel = useMemo(() => {
    if (!comparaison || comparaison.items.length === 0) return null
    const mse =
      comparaison.items.reduce((sum, it) => sum + it.error * it.error, 0) /
      comparaison.items.length
    return Math.sqrt(mse)
  }, [comparaison])

  const statutSync = !sync
    ? '—'
    : sync.isRunning
      ? 'En cours…'
      : sync.lastStatus === 'success'
        ? 'Réussie'
        : sync.lastStatus === 'error'
          ? 'En erreur'
          : 'Jamais lancée'

  return (
    <div className="page-colonne">
      <EnTetePage
        surtitre="Modèle IA"
        titre="Fiabilité du modèle"
        sousTitre="Suivez l’entraînement LightGBM, la synchronisation automatique et la précision réelle des prévisions."
        actions={
          !MODE_MOCK && (
            <button
              type="button"
              className="bouton-secondaire"
              onClick={() => {
                void recharger()
              }}
              disabled={actualisation}
            >
              <IconeRefresh taille={16} />
              {actualisation ? 'Actualisation…' : 'Actualiser'}
            </button>
          )
        }
      />

      {erreur && (
        <div className="bandeau-api-erreur" role="alert">
          {erreur}
        </div>
      )}

      <section className="bloc-kpi" aria-label="Performance">
        <h2 className="bloc-kpi-titre">Performance</h2>
        <div className="grille-kpi grille-kpi-4">
          <KpiTuile
            ton="hero"
            rang={0}
            label="MAE réelle (ventes saisies)"
            valeur={
              comparaison && comparaison.mae !== null
                ? `± ${Math.round(comparaison.mae)}`
                : '—'
            }
            sous={
              comparaison && comparaison.count > 0
                ? `sur ${comparaison.count} jour${comparaison.count > 1 ? 's' : ''} prédit${comparaison.count > 1 ? 's' : ''} & vendu${comparaison.count > 1 ? 's' : ''}`
                : 'En attente de ventes réelles'
            }
            icone={<IconeCible />}
          />
          <KpiTuile
            rang={1}
            label="RMSE réelle (ventes saisies)"
            valeur={rmseReel !== null ? `± ${Math.round(rmseReel)}` : '—'}
            sous={
              comparaison && comparaison.count > 0
                ? 'écart quadratique réel'
                : 'En attente de ventes réelles'
            }
            icone={<IconeEclair />}
            ton="info"
          />
          <KpiTuile
            rang={2}
            label="Jours d’entraînement"
            valeur={run ? nombreFr(run.trainRows) : '—'}
            sous={run ? `${formatCourt(run.trainMinDate.slice(0, 10))} → ${formatCourt(run.trainMaxDate.slice(0, 10))}` : 'Aucun run'}
            icone={<IconeModele />}
          />
          <KpiTuile
            rang={3}
            label="Horizon prédit"
            valeur={run ? `${run.horizonDays} j` : '—'}
            sous={run ? `${run.modelName} · ${run.modelVersion}` : 'Aucun run'}
            icone={<IconeHorloge />}
            ton="ok"
          />
        </div>
      </section>

      <div className="modele-deux-colonnes">
        <section className="carte">
          <h2 className="carte-titre">Synchronisation automatique</h2>
          <dl className="modele-liste">
            <div><dt>Statut</dt><dd>{statutSync}</dd></div>
            <div><dt>Planification</dt><dd>{formaterPlanification(sync?.cronSchedule)}</dd></div>
            <div><dt>Dernière exécution</dt><dd>{sync?.lastRunAt ? dateHeure(sync.lastRunAt) : 'Depuis le démarrage : aucune'}</dd></div>
            {sync?.lastError && <div><dt>Dernière erreur</dt><dd className="modele-erreur">{sync.lastError}</dd></div>}
          </dl>
          <p className="modele-aide">
            Chaque dimanche à 3h, PRONOTE est re-scrapé, les données nettoyées et le modèle ré-entraîné.
          </p>
        </section>

        <section className="carte">
          <h2 className="carte-titre">Ce que le modèle prend en compte</h2>
          <ul className="modele-facteurs">
            {FACTEURS.map((f) => (
              <li key={f.titre}>
                <strong>{f.titre}</strong>
                <span>{f.texte}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="carte">
        <h2 className="carte-titre">Prédit vs réel</h2>
        {chargement ? (
          <p className="page-sous-titre">Chargement…</p>
        ) : !comparaison || comparaison.count === 0 ? (
          <p className="page-sous-titre modele-vide">
            Aucune vente réelle ne correspond encore aux prédictions. Saisissez les repas servis dans « Ventes réelles » pour mesurer la précision du modèle.
          </p>
        ) : (
          <>
            <p className="modele-aide">
              {comparaison.count} jour{comparaison.count > 1 ? 's' : ''} comparé{comparaison.count > 1 ? 's' : ''}
              {comparaison.mae !== null && ` · erreur moyenne réelle ± ${comparaison.mae}`}
            </p>
            <div className="modele-table-wrap">
              <table className="modele-table">
                <thead>
                  <tr><th>Date</th><th>Prédit</th><th>Réel</th><th>Écart</th></tr>
                </thead>
                <tbody>
                  {comparaison.items.slice(-15).reverse().map((it) => (
                    <tr key={it.date}>
                      <td>{formatCourt(it.date)}</td>
                      <td>{nombreFr(it.predictedMeals)}</td>
                      <td>{nombreFr(it.actualMeals)}</td>
                      <td className={it.error > 0 ? 'ecart-plus' : 'ecart-moins'}>
                        {it.error > 0 ? '+' : ''}{it.error}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="carte">
        <h2 className="carte-titre">Historique des entraînements</h2>
        {chargement ? (
          <p className="page-sous-titre">Chargement…</p>
        ) : runs.length === 0 ? (
          <p className="page-sous-titre modele-vide">Aucun entraînement enregistré.</p>
        ) : (
          <div className="modele-table-wrap">
            <table className="modele-table">
              <thead>
                <tr><th>#</th><th>Date</th><th>Modèle</th><th>Jours train</th><th>Prédictions</th></tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>{dateHeure(r.createdAt)}</td>
                    <td>{r.modelName} · {r.modelVersion}</td>
                    <td>{r.trainRows}</td>
                    <td>{r._count?.predictions ?? r.horizonDays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default ModelePage
