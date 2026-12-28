import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import { chargerVentes, enregistrerVenteApi, MODE_MOCK } from '../api/crousApi'
import { usePrevisions } from '../context/previsionsContext'
import type { VenteReelle } from '../types/crous'
import { aujourdhui, formatCourt } from '../utils/dates'
import { COLONNES_MODELE, type ResultatAnalyse } from '../utils/importVentes'
import {
  analyserFichier,
  telechargerModeleCsv,
  telechargerModeleXlsx,
} from '../utils/lireFichierVentes'
import EnTetePage from './EnTetePage'
import { IconeExport, IconeUpload } from './Icones'
import '../pages/PrevisionsPage.css'
import './VentesPage.css'

function VentesPage() {
  const { recharger } = usePrevisions()
  const [ventes, setVentes] = useState<VenteReelle[]>([])
  const [chargement, setChargement] = useState<boolean>(!MODE_MOCK)
  const [erreurApi, setErreurApi] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)

  // Formulaire manuel : uniquement Date + Repas servis
  const [date, setDate] = useState<string>(aujourdhui())
  const [mealsServed, setMealsServed] = useState<string>('')

  // Import Excel / CSV
  const inputFichierRef = useRef<HTMLInputElement | null>(null)
  const [survolDrop, setSurvolDrop] = useState(false)
  const [nomFichier, setNomFichier] = useState<string | null>(null)
  const [analyse, setAnalyse] = useState<ResultatAnalyse | null>(null)
  const [analyseEnCours, setAnalyseEnCours] = useState(false)
  const [importEnCours, setImportEnCours] = useState(false)
  const [progressionImport, setProgressionImport] = useState<string | null>(null)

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

  function chargerDansFormulaire(v: VenteReelle) {
    setDate(v.date)
    setMealsServed(String(v.mealsServed))
    setNotice(null)
  }

  async function traiterFichier(fichier: File) {
    setAnalyseEnCours(true)
    setNomFichier(fichier.name)
    setAnalyse(null)
    setErreurApi(null)
    setNotice(null)
    const res = await analyserFichier(fichier)
    setAnalyse(res)
    setAnalyseEnCours(false)
  }

  function onSelectionFichier(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) void traiterFichier(f)
  }

  function onDropFichier(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setSurvolDrop(false)
    const f = e.dataTransfer.files?.[0]
    if (f) void traiterFichier(f)
  }

  async function importerLignesValides() {
    if (!analyse || !analyse.ok || importEnCours) return
    setImportEnCours(true)
    setErreurApi(null)
    setNotice(null)

    const enregistrees: VenteReelle[] = []
    try {
      for (let i = 0; i < analyse.lignes.length; i++) {
        const l = analyse.lignes[i]
        setProgressionImport(`Import ${i + 1} / ${analyse.lignes.length}…`)
        if (MODE_MOCK) {
          enregistrees.push({
            id: Date.now() + i,
            date: l.date,
            dayOfWeek: '',
            studentEffectif: null,
            mealsServed: l.repas,
            losses: 0,
            stockout: false,
            notes: null,
            source: 'IMPORT',
          })
        } else {
          const saved = await enregistrerVenteApi({
            date: l.date,
            mealsServed: l.repas,
          })
          enregistrees.push(saved)
        }
      }

      setVentes((prev) => {
        const parDate = new Map(prev.map((v) => [v.date, v]))
        for (const item of enregistrees) parDate.set(item.date, item)
        return Array.from(parDate.values())
      })
      setNotice(
        `${enregistrees.length} ligne${enregistrees.length > 1 ? 's' : ''} importée${enregistrees.length > 1 ? 's' : ''} avec succès depuis « ${nomFichier} ».`,
      )
      setAnalyse(null)
      setNomFichier(null)
      void recharger()
    } catch (err) {
      setErreurApi(
        err instanceof Error ? err.message : 'Erreur pendant l’import des ventes',
      )
    } finally {
      setImportEnCours(false)
      setProgressionImport(null)
    }
  }

  async function soumettreVente(e: FormEvent) {
    e.preventDefault()
    if (enCours) return

    const repas = Number.parseInt(mealsServed, 10)

    if (!date) {
      setErreurApi('Indiquez une date.')
      return
    }
    if (!Number.isFinite(repas) || repas < 0) {
      setErreurApi('Indiquez un nombre de repas vendus valide (≥ 0).')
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
          losses: 0,
          stockout: false,
          notes: null,
          source: 'MANUAL',
        }
        setVentes((prev) => [fake, ...prev.filter((v) => v.date !== date)])
      } else {
        const saved = await enregistrerVenteApi({
          date,
          mealsServed: repas,
        })
        setVentes((prev) => [saved, ...prev.filter((v) => v.date !== saved.date)])
      }
      setNotice(`Ventes du ${formatCourt(date)} enregistrées (${repas} repas).`)
      setMealsServed('')
      void recharger()
    } catch (err) {
      setErreurApi(
        err instanceof Error ? err.message : 'Erreur lors de l’enregistrement',
      )
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div className="page-colonne">
      <EnTetePage
        titre="Ventes réelles"
        sousTitre="Ajoutez vos ventes réelles par jour (ex. 2026-01-01 : 400 repas) manuellement ou via un fichier Excel / CSV."
        actions={
          <>
            <button
              type="button"
              className="bouton-secondaire"
              onClick={() => {
                void telechargerModeleXlsx()
              }}
            >
              <IconeExport taille={15} />
              Modèle Excel (.xlsx)
            </button>
            <button
              type="button"
              className="bouton-secondaire"
              onClick={telechargerModeleCsv}
            >
              <IconeExport taille={15} />
              Modèle CSV (.csv)
            </button>
          </>
        }
      />

      {erreurApi && (
        <div className="bandeau-api-erreur ventes-bandeau" role="alert">
          <span>{erreurApi}</span>
          <button
            type="button"
            className="bandeau-fermer"
            onClick={() => setErreurApi(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="ventes-notice" role="status">
          <span>{notice}</span>
          <button
            type="button"
            className="bandeau-fermer"
            onClick={() => setNotice(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      <div className="ventes-grille">
        <section className="carte ventes-import-carte">
          <div>
            <h2 className="carte-titre">Importer un fichier Excel ou CSV</h2>
            <p className="carte-sous-titre">
              Le fichier doit contenir les 2 colonnes attendues (une ligne d’exemple est incluse dans le modèle téléchargeable).
            </p>
          </div>

          <div
            className={`dropzone ${survolDrop ? 'dropzone-actif' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setSurvolDrop(true)
            }}
            onDragLeave={() => setSurvolDrop(false)}
            onDrop={onDropFichier}
            onClick={() => inputFichierRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                inputFichierRef.current?.click()
              }
            }}
          >
            <input
              ref={inputFichierRef}
              type="file"
              accept=".xlsx,.csv"
              className="visuellement-cache"
              onChange={onSelectionFichier}
            />
            <span className="dropzone-icone">
              <IconeUpload taille={22} />
            </span>
            <strong>
              {analyseEnCours
                ? 'Analyse et vérification en cours…'
                : nomFichier
                  ? `Fichier sélectionné : ${nomFichier}`
                  : 'Déposez un fichier .xlsx ou .csv ici'}
            </strong>
            <span className="dropzone-aide">
              ou cliquez pour parcourir (max 5 Mo · 5 000 lignes)
            </span>
          </div>

          <div className="colonnes-resume">
            <span className="colonnes-titre">
              Colonnes attendues (format date : AAAA-MM-JJ, ex. 2026-01-01) :
            </span>
            <div className="colonnes-liste">
              {COLONNES_MODELE.map((c) => (
                <span key={c.cle} className="pill pill-violet" title={c.description}>
                  {c.cle} *
                </span>
              ))}
            </div>
          </div>

          {analyse && (
            <div className={`analyse-bloc ${analyse.ok ? 'analyse-ok' : 'analyse-refus'}`}>
              <div className="analyse-entete">
                <strong>
                  {analyse.ok
                    ? `Fichier valide · ${analyse.lignes.length} ligne${analyse.lignes.length > 1 ? 's' : ''} prête${analyse.lignes.length > 1 ? 's' : ''} à importer`
                    : 'Fichier refusé — format non conforme'}
                </strong>
                <button
                  type="button"
                  className="bandeau-fermer"
                  onClick={() => {
                    setAnalyse(null)
                    setNomFichier(null)
                  }}
                  aria-label="Réinitialiser l’import"
                >
                  ×
                </button>
              </div>

              {analyse.erreursFichier.length > 0 && (
                <ul className="analyse-erreurs">
                  {analyse.erreursFichier.map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              )}

              {analyse.erreursLignes.length > 0 && (
                <div className="analyse-lignes-err">
                  <p>
                    {analyse.erreursLignes.length} erreur
                    {analyse.erreursLignes.length > 1 ? 's' : ''} détectée
                    {analyse.erreursLignes.length > 1 ? 's' : ''} :
                  </p>
                  <ul>
                    {analyse.erreursLignes.slice(0, 8).map((err, i) => (
                      <li key={i}>
                        <strong>Ligne {err.ligne} :</strong> {err.motif}
                      </li>
                    ))}
                    {analyse.erreursLignes.length > 8 && (
                      <li>
                        … et {analyse.erreursLignes.length - 8} autre(s) ligne(s) en erreur.
                      </li>
                    )}
                  </ul>
                </div>
              )}

              {analyse.avertissements.length > 0 && (
                <ul className="analyse-avertissements">
                  {analyse.avertissements.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}

              {analyse.ok && (
                <>
                  <div className="asil-table-wrap analyse-preview">
                    <table className="asil-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th className="num">Ventes repas 1 €</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analyse.lignes.slice(0, 6).map((l) => (
                          <tr key={l.date}>
                            <td className="td-fort">{formatCourt(l.date)}</td>
                            <td className="num td-fort">{l.repas.toLocaleString('fr-FR')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {analyse.lignes.length > 6 && (
                      <p className="analyse-suite">
                        + {analyse.lignes.length - 6} autre(s) ligne(s) nettoyée(s)
                      </p>
                    )}
                  </div>

                  <div className="analyse-actions">
                    <button
                      type="button"
                      className="bouton"
                      onClick={() => {
                        void importerLignesValides()
                      }}
                      disabled={importEnCours}
                    >
                      {progressionImport ??
                        `Importer ${analyse.lignes.length} ligne${analyse.lignes.length > 1 ? 's' : ''}`}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        <section className="carte">
          <h2 className="carte-titre">Ajouter une vente manuellement</h2>
          <p className="carte-sous-titre">
            Saisissez la date et le nombre de repas vendus ce jour.
          </p>

          <form className="ventes-formulaire" onSubmit={soumettreVente}>
            <label className="champ">
              Date *
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <label className="champ">
              Repas vendus *
              <input
                type="number"
                min={0}
                placeholder="Ex. 420"
                value={mealsServed}
                onChange={(e) => setMealsServed(e.target.value)}
              />
            </label>

            <button type="submit" className="bouton" disabled={enCours}>
              {enCours ? 'Enregistrement…' : 'Enregistrer la vente'}
            </button>
          </form>
        </section>
      </div>

      <section className="carte">
        <div className="carte-entete-ligne">
          <div>
            <h2 className="carte-titre">Historique enregistré</h2>
            <p className="carte-sous-titre">
              {ventes.length} jour{ventes.length > 1 ? 's' : ''} enregistré
              {ventes.length > 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {chargement ? (
          <p className="carte-sous-titre">Chargement de l’historique…</p>
        ) : ventesTriees.length === 0 ? (
          <p className="carte-sous-titre">
            Aucune vente enregistrée pour le moment. Importez un fichier Excel/CSV ou saisissez une journée ci-dessus.
          </p>
        ) : (
          <div className="asil-table-wrap">
            <table className="asil-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Jour</th>
                  <th className="num">Repas vendus</th>
                  <th>Source</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {ventesTriees.map((v) => (
                  <tr key={v.id}>
                    <td className="td-fort">{formatCourt(v.date)}</td>
                    <td>{v.dayOfWeek || '—'}</td>
                    <td className="num td-fort">{v.mealsServed.toLocaleString('fr-FR')}</td>
                    <td>
                      <span className="pill pill-muted">{v.source}</span>
                    </td>
                    <td className="num">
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
  )
}

export default VentesPage
