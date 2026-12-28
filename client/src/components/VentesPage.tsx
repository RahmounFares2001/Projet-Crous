import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { chargerVentes, enregistrerVenteApi, MODE_MOCK } from '../api/crousApi'
import type { VenteReelle } from '../types/crous'
import { aujourdhui, formatCourt } from '../utils/dates'
import './VentesPage.css'

function VentesPage() {
  const [ventes, setVentes] = useState<VenteReelle[]>([])
  const [chargement, setChargement] = useState<boolean>(!MODE_MOCK)
  const [erreurApi, setErreurApi] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)

  const [date, setDate] = useState<string>(aujourdhui())
  const [mealsServed, setMealsServed] = useState<string>('')
  const [losses, setLosses] = useState<string>('0')
  const [stockout, setStockout] = useState<boolean>(false)
  const [notes, setNotes] = useState<string>('')

  useEffect(() => {
    if (MODE_MOCK) return
    let actif = true
    chargerVentes()
      .then((liste) => {
        if (!actif) return
        setVentes(liste)
        setErreurApi(null)
      })
      .catch((err) => {
        if (!actif) return
        setErreurApi(
          err instanceof Error ? err.message : 'Impossible de charger les ventes',
        )
      })
      .finally(() => {
        if (actif) setChargement(false)
      })
    return () => {
      actif = false
    }
  }, [])

  const ventesTriees = useMemo(
    () => [...ventes].sort((a, b) => b.date.localeCompare(a.date)),
    [ventes],
  )

  const stats = useMemo(() => {
    const totalRepas = ventes.reduce((acc, v) => acc + v.mealsServed, 0)
    const totalPertes = ventes.reduce((acc, v) => acc + v.losses, 0)
    const ruptures = ventes.filter((v) => v.stockout).length
    return { totalRepas, totalPertes, ruptures }
  }, [ventes])

  function chargerDansFormulaire(v: VenteReelle) {
    setDate(v.date)
    setMealsServed(String(v.mealsServed))
    setLosses(String(v.losses))
    setStockout(v.stockout)
    setNotes(v.notes ?? '')
    setNotice(null)
  }

  async function soumettreVente(e: FormEvent) {
    e.preventDefault()
    if (enCours) return

    const repas = Number.parseInt(mealsServed, 10)
    const pertes = Number.parseInt(losses || '0', 10)

    if (!date) {
      setErreurApi('Indiquez une date.')
      return
    }
    if (!Number.isFinite(repas) || repas < 0) {
      setErreurApi('Indiquez un nombre de repas servis valide (≥ 0).')
      return
    }
    if (!Number.isFinite(pertes) || pertes < 0) {
      setErreurApi('Le nombre de pertes doit être ≥ 0.')
      return
    }

    setEnCours(true)
    setErreurApi(null)
    setNotice(null)

    try {
      if (MODE_MOCK) {
        const fake: VenteReelle = {
          id: Date.now(),
          date,
          dayOfWeek: '',
          studentEffectif: null,
          mealsServed: repas,
          losses: pertes,
          stockout,
          notes: notes.trim() || null,
          source: 'MOCK',
        }
        setVentes((prev) => {
          const filtered = prev.filter((v) => v.date !== date)
          return [fake, ...filtered]
        })
      } else {
        const saved = await enregistrerVenteApi({
          date,
          mealsServed: repas,
          losses: pertes,
          stockout,
          notes: notes.trim() || undefined,
        })
        setVentes((prev) => {
          const filtered = prev.filter((v) => v.date !== saved.date)
          return [saved, ...filtered]
        })
      }
      setNotice(
        `Ventes du ${formatCourt(date)} enregistrées (${repas} repas servis).`,
      )
      setMealsServed('')
      setLosses('0')
      setStockout(false)
      setNotes('')
    } catch (err) {
      setErreurApi(
        err instanceof Error ? err.message : 'Erreur lors de l’enregistrement',
      )
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div className="ventes-conteneur">
      <div className="ventes-entete">
        <div>
          <h1 className="page-titre">Ventes réelles</h1>
          <p className="page-sous-titre">
            Saisissez les repas réellement servis chaque jour pour enrichir les prochains entraînements LightGBM.
          </p>
        </div>
      </div>

      {erreurApi && (
        <div className="notice-ui ventes-erreur" role="alert">
          <span>{erreurApi}</span>
          <button
            type="button"
            className="notice-fermer"
            onClick={() => setErreurApi(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="notice-ui" role="status">
          <span>{notice}</span>
          <button
            type="button"
            className="notice-fermer"
            onClick={() => setNotice(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      <div className="ventes-grille">
        <section className="carte">
          <h2 className="carte-titre">Enregistrer un service</h2>
          <form className="ventes-formulaire" onSubmit={soumettreVente}>
            <label className="champ">
              Date du service *
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <div className="grille-2col">
              <label className="champ">
                Repas servis *
                <input
                  type="number"
                  min={0}
                  placeholder="Ex. 620"
                  value={mealsServed}
                  onChange={(e) => setMealsServed(e.target.value)}
                />
              </label>

              <label className="champ">
                Pertes / invendus
                <input
                  type="number"
                  min={0}
                  value={losses}
                  onChange={(e) => setLosses(e.target.value)}
                />
              </label>
            </div>

            <label className="ventes-checkbox">
              <input
                type="checkbox"
                checked={stockout}
                onChange={(e) => setStockout(e.target.checked)}
              />
              <span>Rupture de stock constatée en fin de service</span>
            </label>

            <label className="champ">
              Notes (facultatif)
              <input
                type="text"
                placeholder="Ex. Grève transports, événement campus…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            <button type="submit" className="bouton" disabled={enCours}>
              {enCours ? 'Enregistrement…' : 'Enregistrer les ventes'}
            </button>
          </form>
        </section>

        <section className="carte">
          <div className="ventes-histo-entete">
            <div>
              <h2 className="carte-titre">Historique enregistré</h2>
              <p className="ventes-histo-resume">
                {ventes.length} jour{ventes.length > 1 ? 's' : ''} ·{' '}
                {stats.totalRepas.toLocaleString('fr-FR')} repas ·{' '}
                {stats.totalPertes.toLocaleString('fr-FR')} pertes ·{' '}
                {stats.ruptures} rupture{stats.ruptures > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          {chargement ? (
            <p className="page-sous-titre">Chargement de l’historique…</p>
          ) : ventesTriees.length === 0 ? (
            <p className="page-sous-titre">
              Aucune vente enregistrée pour le moment. Utilisez le formulaire ci-contre pour saisir le service du jour.
            </p>
          ) : (
            <div className="ventes-table-wrap">
              <table className="ventes-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Jour</th>
                    <th>Repas servis</th>
                    <th>Pertes</th>
                    <th>Rupture</th>
                    <th>Source</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {ventesTriees.map((v) => (
                    <tr key={v.id}>
                      <td>{formatCourt(v.date)}</td>
                      <td>{v.dayOfWeek || '—'}</td>
                      <td>
                        <strong>{v.mealsServed.toLocaleString('fr-FR')}</strong>
                      </td>
                      <td>{v.losses}</td>
                      <td>{v.stockout ? 'Oui' : 'Non'}</td>
                      <td>{v.source}</td>
                      <td>
                        <button
                          type="button"
                          className="lien-reset"
                          onClick={() => chargerDansFormulaire(v)}
                        >
                          Modifier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default VentesPage
