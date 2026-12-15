// Écran d'accueil : assemble tous les composants comme sur la maquette.
//
//  ┌ En-tête (titre, badge « Données d'exemple », date du jour) ┐
//  │ Carte du jour │ KPI présents │ KPI hier │ KPI tolérance   │
//  │ Prévision de la semaine        │ Formulaire de saisie     │
//  │ Tableau de l'historique                                   │
//  └───────────────────────────────────────────────────────────┘

import { MODE_MOCK } from './api'
import { useDonnees } from './hooks/useDonnees'
import CarteDuJour from './components/CarteDuJour'
import CarteKpi from './components/CarteKpi'
import type { CouleurKpi } from './components/CarteKpi'
import PrevisionSemaine from './components/PrevisionSemaine'
import FormulaireRepas from './components/FormulaireRepas'
import TableauHistorique from './components/TableauHistorique'
import { ajouterJours, aujourdhui, formatCourt, formatLong } from './utils/dates'
import { comparerEstimeServi, formaterEcart } from './utils/estimation'
import type { LigneHistorique } from './utils/estimation'
import './App.css'

/** Ce qu'il faut afficher dans une CarteKpi. */
interface ContenuCarte {
  titre: string
  valeur: string
  sousTexte: string
  couleur: CouleurKpi
}

/** Contenu de la carte « Repas servis hier » (ou dernier jour de service). */
function carteDernierService(lignes: LigneHistorique[]): ContenuCarte {
  const derniere = lignes[0]
  if (!derniere) {
    return {
      titre: 'Repas servis hier',
      valeur: '—',
      sousTexte: 'Aucun repas saisi',
      couleur: 'neutre',
    }
  }

  // Le lundi, « hier » était dimanche : on affiche alors la date du dernier service
  const estHier = derniere.date === ajouterJours(aujourdhui(), -1)
  const titre = estHier
    ? 'Repas servis hier'
    : `Repas servis le ${formatCourt(derniere.date).toLowerCase()}`

  if (derniere.ecart === null) {
    return {
      titre,
      valeur: String(derniere.servis),
      sousTexte: "Pas d'estimation ce jour-là",
      couleur: 'neutre',
    }
  }
  return {
    titre,
    valeur: String(derniere.servis),
    sousTexte: `Écart ${formaterEcart(derniere.ecart)} · ${derniere.dansTolerance ? 'dans la tolérance' : 'hors tolérance'}`,
    couleur: derniere.dansTolerance ? 'ok' : 'alerte',
  }
}

/** Nombre de jours dans la tolérance sur les 4 dernières semaines (ex. « 17 / 20 »). */
function texteJoursDansTolerance(lignes: LigneHistorique[]): string {
  const debut = ajouterJours(aujourdhui(), -28)
  const joursEvalues = lignes.filter((l) => l.date >= debut && l.dansTolerance !== null)
  if (joursEvalues.length === 0) return '—'
  const joursOk = joursEvalues.filter((l) => l.dansTolerance).length
  return `${joursOk} / ${joursEvalues.length}`
}

function App() {
  // Chargement des données (voir hooks/useDonnees.ts)
  const { donnees, chargement, erreur, recharger } = useDonnees()

  // Calculs pour les cartes KPI et le tableau
  const lignes = donnees ? comparerEstimeServi(donnees.repas, donnees.kpi.toleranceRepas) : []
  const dernierService = carteDernierService(lignes)
  const effectif = donnees?.kpi.effectifPresent ?? null

  return (
    <div className="page">
      <div className="contenu">
        <header className="entete">
          <div className="entete-titres">
            <p className="entete-lieu">Cafétéria CROUS · UFR ST · Campus du Pelvoux</p>
            <h1 className="entete-titre">Prévision des repas</h1>
          </div>
          <div className="entete-infos">
            {/* Badge visible uniquement avec les données d'exemple */}
            {MODE_MOCK && <span className="badge badge-alerte">Données d'exemple</span>}
            <span className="entete-date">{formatLong(aujourdhui())}</span>
          </div>
        </header>

        {erreur && (
          <div className="bandeau-erreur" role="alert">
            <p>
              Impossible de charger les données. <span className="bandeau-detail">{erreur}</span>
            </p>
            <button type="button" className="bouton" onClick={recharger}>
              Réessayer
            </button>
          </div>
        )}

        <div className="ligne-kpi">
          <CarteDuJour kpi={donnees?.kpi ?? null} chargement={chargement} />
          <CarteKpi
            titre="Étudiants présents le midi"
            valeur={chargement ? '…' : effectif === null ? '—' : String(effectif)}
            sousTexte={
              effectif === null
                ? 'En attente des emplois du temps (Hyperplanning)'
                : "D'après les emplois du temps"
            }
          />
          <CarteKpi
            titre={dernierService.titre}
            valeur={chargement ? '…' : dernierService.valeur}
            sousTexte={chargement ? 'Chargement…' : dernierService.sousTexte}
            couleur={dernierService.couleur}
          />
          <CarteKpi
            titre="Jours dans la tolérance"
            valeur={chargement ? '…' : texteJoursDansTolerance(lignes)}
            sousTexte="Sur les 4 dernières semaines"
          />
        </div>

        <div className="ligne-milieu">
          <PrevisionSemaine prevision={donnees?.prevision ?? []} chargement={chargement} />
          <FormulaireRepas onEnregistre={recharger} />
        </div>

        <TableauHistorique lignes={lignes} chargement={chargement} />
      </div>
    </div>
  )
}

export default App
