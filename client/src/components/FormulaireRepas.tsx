// Formulaire de saisie des repas servis un jour donné.
// - vérifie les valeurs avant l'envoi (date obligatoire, nombres entiers ≥ 0)
// - affiche un message de succès ou d'erreur
// - prévient le parent (onEnregistre) pour qu'il recharge les données

import { useState } from 'react'
import type { FormEvent } from 'react'
import { ajouterRepas } from '../api'
import { aujourdhui, formatLong, jourDeServicePrecedent } from '../utils/dates'
import './FormulaireRepas.css'

interface Props {
  /** Appelé après un enregistrement réussi (pour tout recharger). */
  onEnregistre: () => void
}

/** Messages d'erreur par champ (absent = pas d'erreur). */
interface Erreurs {
  date?: string
  servis?: string
  pertes?: string
}

/** true si le texte est un nombre entier positif ou nul (ex. « 251 »). */
function estEntierPositif(texte: string): boolean {
  return /^\d+$/.test(texte.trim())
}

/** Vérifie les champs et renvoie les erreurs trouvées. */
function valider(date: string, servis: string, pertes: string): Erreurs {
  const erreurs: Erreurs = {}

  if (!date) {
    erreurs.date = 'La date est obligatoire.'
  } else if (date > aujourdhui()) {
    erreurs.date = 'La date ne peut pas être dans le futur.'
  }

  if (servis.trim() === '') {
    erreurs.servis = 'Le nombre de repas servis est obligatoire.'
  } else if (!estEntierPositif(servis)) {
    erreurs.servis = 'Entrez un nombre entier positif (ex. 251).'
  }

  // Les pertes sont facultatives : on ne vérifie que si le champ est rempli
  if (pertes.trim() !== '' && !estEntierPositif(pertes)) {
    erreurs.pertes = 'Entrez un nombre entier positif (ex. 15), ou laissez vide.'
  }

  return erreurs
}

function FormulaireRepas({ onEnregistre }: Props) {
  // Valeurs des champs (gardées en texte, comme dans les <input>)
  const [date, setDate] = useState(jourDeServicePrecedent(aujourdhui()))
  const [servis, setServis] = useState('')
  const [pertes, setPertes] = useState('')
  const [rupture, setRupture] = useState(false)

  const [erreurs, setErreurs] = useState<Erreurs>({})
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [succes, setSucces] = useState<string | null>(null)
  const [erreurServeur, setErreurServeur] = useState<string | null>(null)

  async function gererEnvoi(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault() // empêche le rechargement de la page
    setSucces(null)
    setErreurServeur(null)

    const nouvellesErreurs = valider(date, servis, pertes)
    setErreurs(nouvellesErreurs)
    if (Object.keys(nouvellesErreurs).length > 0) {
      return // on n'envoie rien tant qu'il y a des erreurs
    }

    setEnvoiEnCours(true)
    try {
      await ajouterRepas({
        date,
        servis: Number(servis),
        // On n'envoie les pertes que si elles ont été saisies
        ...(pertes.trim() !== '' && { pertes: Number(pertes) }),
        rupture,
      })
      setSucces(`Repas du ${formatLong(date).toLowerCase()} enregistrés.`)
      // On vide les champs pour la saisie suivante
      setServis('')
      setPertes('')
      setRupture(false)
      onEnregistre()
    } catch (erreur) {
      setErreurServeur(
        erreur instanceof Error ? erreur.message : "Impossible d'enregistrer les repas.",
      )
    } finally {
      setEnvoiEnCours(false)
    }
  }

  return (
    // id="saisie" : cible du bouton « Saisir les repas servis » de la carte du jour
    // noValidate : on affiche nos propres messages d'erreur, en français
    <form id="saisie" className="carte formulaire" onSubmit={gererEnvoi} noValidate>
      <h2 className="carte-titre">Saisir les repas servis</h2>

      <label className="formulaire-champ">
        Date
        <input
          type="date"
          value={date}
          max={aujourdhui()}
          required
          onChange={(e) => setDate(e.target.value)}
          aria-invalid={erreurs.date !== undefined}
          aria-describedby={erreurs.date ? 'erreur-date' : undefined}
        />
        {erreurs.date && (
          <span id="erreur-date" className="formulaire-erreur-champ">
            {erreurs.date}
          </span>
        )}
      </label>

      <label className="formulaire-champ">
        Repas servis
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          placeholder="ex. 251"
          value={servis}
          required
          onChange={(e) => setServis(e.target.value)}
          aria-invalid={erreurs.servis !== undefined}
          aria-describedby={erreurs.servis ? 'erreur-servis' : undefined}
        />
        {erreurs.servis && (
          <span id="erreur-servis" className="formulaire-erreur-champ">
            {erreurs.servis}
          </span>
        )}
      </label>

      <label className="formulaire-champ">
        Pertes (facultatif)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          placeholder="ex. 15"
          value={pertes}
          onChange={(e) => setPertes(e.target.value)}
          aria-invalid={erreurs.pertes !== undefined}
          aria-describedby={erreurs.pertes ? 'erreur-pertes' : undefined}
        />
        {erreurs.pertes && (
          <span id="erreur-pertes" className="formulaire-erreur-champ">
            {erreurs.pertes}
          </span>
        )}
      </label>

      <label className="formulaire-case">
        <input
          type="checkbox"
          checked={rupture}
          onChange={(e) => setRupture(e.target.checked)}
        />
        Rupture de stock ce jour-là
      </label>

      <button type="submit" className="bouton" disabled={envoiEnCours}>
        {envoiEnCours ? 'Enregistrement…' : 'Enregistrer'}
      </button>

      {/* role="status" / role="alert" : messages annoncés par les lecteurs d'écran */}
      {succes && (
        <p className="formulaire-message formulaire-succes" role="status">
          ✓ {succes}
        </p>
      )}
      {erreurServeur && (
        <p className="formulaire-message formulaire-erreur" role="alert">
          Erreur : {erreurServeur}
        </p>
      )}
    </form>
  )
}

export default FormulaireRepas
