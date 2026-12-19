import { useState } from 'react'
import type {
  ContexteFiltre,
  FiltresPrevision,
  HorizonRapide,
  ModeOuverture,
  TriPrevision,
} from '../types/crous'
import { DATE_MAX_PREVISION, DATE_MIN_PREVISION } from '../data/mockPredictions'
import { ajouterJours } from '../utils/dates'
import './FiltresPrevisions.css'

interface Props {
  filtres: FiltresPrevision
  nbResultats: number
  onChangerFiltres: (maj: FiltresPrevision) => void
  onReinitialiser: () => void
}

const HORIZONS: { id: HorizonRapide; label: string; jours?: number }[] = [
  { id: '7', label: '7 jours', jours: 7 },
  { id: '14', label: '14 jours', jours: 14 },
  { id: '30', label: '30 jours', jours: 30 },
  { id: '60', label: '60 jours', jours: 60 },
  { id: 'tout', label: '6 mois' },
]

const JOURS_SEMAINE: { index: number; label: string }[] = [
  { index: 1, label: 'Lun' },
  { index: 2, label: 'Mar' },
  { index: 3, label: 'Mer' },
  { index: 4, label: 'Jeu' },
  { index: 5, label: 'Ven' },
  { index: 6, label: 'Sam' },
  { index: 0, label: 'Dim' },
]

type VueRapide =
  | 'tous'
  | 'ouverts'
  | 'fermes'
  | 'pic'
  | 'vacances'
  | 'ramadan'
  | 'stage'
  | 'weekend'
  | 'ferie'

function obtenirVueRapide(f: FiltresPrevision): VueRapide {
  if (f.contextes.length === 1) return f.contextes[0]
  if (f.ouverture === 'ouverts') return 'ouverts'
  if (f.ouverture === 'fermes') return 'fermes'
  return 'tous'
}

function FiltresPrevisions({
  filtres,
  nbResultats,
  onChangerFiltres,
  onReinitialiser,
}: Props) {
  const [avancesOuverts, setAvancesOuverts] = useState(false)

  function appliquerHorizon(h: (typeof HORIZONS)[number]) {
    if (h.id === 'tout') {
      onChangerFiltres({
        ...filtres,
        horizon: 'tout',
        dateDebut: DATE_MIN_PREVISION,
        dateFin: DATE_MAX_PREVISION,
      })
      return
    }
    const fin = ajouterJours(DATE_MIN_PREVISION, (h.jours ?? 30) - 1)
    onChangerFiltres({
      ...filtres,
      horizon: h.id,
      dateDebut: DATE_MIN_PREVISION,
      dateFin: fin > DATE_MAX_PREVISION ? DATE_MAX_PREVISION : fin,
    })
  }

  function appliquerVueRapide(valeur: VueRapide) {
    if (valeur === 'tous' || valeur === 'ouverts' || valeur === 'fermes') {
      onChangerFiltres({
        ...filtres,
        ouverture: valeur as ModeOuverture,
        contextes: [],
      })
      return
    }
    onChangerFiltres({
      ...filtres,
      ouverture: 'tous',
      contextes: [valeur as ContexteFiltre],
    })
  }

  function basculerJourSemaine(jourIdx: number) {
    const deja = filtres.joursSemaine.includes(jourIdx)
    const suivants = deja
      ? filtres.joursSemaine.filter((j) => j !== jourIdx)
      : [...filtres.joursSemaine, jourIdx]
    onChangerFiltres({ ...filtres, joursSemaine: suivants })
  }

  const filtresModifies =
    filtres.horizon !== '30' ||
    filtres.joursSemaine.length > 0 ||
    filtres.ouverture !== 'tous' ||
    filtres.contextes.length > 0 ||
    filtres.recherche.trim() !== '' ||
    filtres.tri !== 'date-asc'

  return (
    <section className="carte filtres-barre" aria-label="Filtres de prédiction">
      <div className="filtres-ligne-principale">
        <div className="filtres-gauche">
          <div className="horizon-groupe" role="group" aria-label="Période">
            {HORIZONS.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`seg-btn ${filtres.horizon === h.id ? 'seg-btn-actif' : ''}`}
                onClick={() => appliquerHorizon(h)}
              >
                {h.label}
              </button>
            ))}
          </div>

          <select
            className="select-epure"
            aria-label="Filtrer par contexte"
            value={obtenirVueRapide(filtres)}
            onChange={(e) => appliquerVueRapide(e.target.value as VueRapide)}
          >
            <option value="tous">Tous les jours</option>
            <option value="ouverts">Jours ouverts uniquement</option>
            <option value="fermes">Jours fermés (0 repas)</option>
            <option value="pic">Forte affluence (≥ 700 repas)</option>
            <option value="vacances">Vacances universitaires</option>
            <option value="ramadan">Période de Ramadan</option>
            <option value="stage">Périodes de stages (M2/M1/L2)</option>
            <option value="weekend">Week-ends</option>
            <option value="ferie">Jours fériés</option>
          </select>
        </div>

        <div className="filtres-droite">
          <span className="compteur-discret">
            {nbResultats} jour{nbResultats > 1 ? 's' : ''}
          </span>

          <button
            type="button"
            className={`bouton-secondaire bouton-filtres ${avancesOuverts ? 'bouton-filtres-actif' : ''}`}
            onClick={() => setAvancesOuverts((o) => !o)}
            aria-expanded={avancesOuverts}
          >
            {avancesOuverts ? 'Masquer les options' : 'Plus de filtres'}
          </button>

          {filtresModifies && (
            <button
              type="button"
              className="lien-reset"
              onClick={onReinitialiser}
            >
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {avancesOuverts && (
        <div className="filtres-tiroir">
          <label className="champ-filtre">
            Date de début
            <input
              type="date"
              value={filtres.dateDebut}
              min={DATE_MIN_PREVISION}
              max={filtres.dateFin || DATE_MAX_PREVISION}
              onChange={(e) =>
                onChangerFiltres({
                  ...filtres,
                  horizon: 'perso',
                  dateDebut: e.target.value,
                })
              }
            />
          </label>

          <label className="champ-filtre">
            Date de fin
            <input
              type="date"
              value={filtres.dateFin}
              min={filtres.dateDebut || DATE_MIN_PREVISION}
              max={DATE_MAX_PREVISION}
              onChange={(e) =>
                onChangerFiltres({
                  ...filtres,
                  horizon: 'perso',
                  dateFin: e.target.value,
                })
              }
            />
          </label>

          <label className="champ-filtre champ-recherche">
            Rechercher une date ou un jour
            <input
              type="search"
              placeholder="Ex. 14 déc, Lundi…"
              value={filtres.recherche}
              onChange={(e) =>
                onChangerFiltres({ ...filtres, recherche: e.target.value })
              }
            />
          </label>

          <label className="champ-filtre">
            Tri
            <select
              value={filtres.tri}
              onChange={(e) =>
                onChangerFiltres({
                  ...filtres,
                  tri: e.target.value as TriPrevision,
                })
              }
            >
              <option value="date-asc">Date croissante</option>
              <option value="date-desc">Date décroissante</option>
              <option value="repas-desc">Repas à préparer (plus élevé)</option>
              <option value="effectif-desc">Effectif (plus élevé)</option>
            </select>
          </label>

          <div className="champ-filtre champ-jours">
            <span>Jours de semaine</span>
            <div className="chips-jours">
              {JOURS_SEMAINE.map((j) => (
                <button
                  key={j.index}
                  type="button"
                  className={`chip-jour ${filtres.joursSemaine.includes(j.index) ? 'chip-jour-actif' : ''}`}
                  onClick={() => basculerJourSemaine(j.index)}
                >
                  {j.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default FiltresPrevisions
