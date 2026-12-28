import { useEffect, useMemo, useRef, useState } from 'react'
import { IconePleinEcran } from '../components/Icones'
import { usePrevisions } from '../context/previsionsContext'
import { aujourdhui, formatCourt, majuscule } from '../utils/dates'
import { nombreFr } from '../utils/stats'
import './EcranCuisinePage.css'

function EcranCuisinePage() {
  const { previsions, chargement, erreur } = usePrevisions()
  const conteneurRef = useRef<HTMLDivElement | null>(null)
  const [pleinEcran, setPleinEcran] = useState(false)
  const dateAujourdhui = aujourdhui()

  useEffect(() => {
    function onChange() {
      setPleinEcran(document.fullscreenElement === conteneurRef.current)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const septJours = useMemo(() => {
    const futurs = previsions.filter((d) => d.date >= dateAujourdhui)
    const source = futurs.length > 0 ? futurs : previsions
    const ouverts = source.filter((d) => d.estOuvert)
    return (ouverts.length > 0 ? ouverts : source).slice(0, 7)
  }, [previsions, dateAujourdhui])

  async function basculerPleinEcran() {
    if (!conteneurRef.current) return
    if (document.fullscreenElement === conteneurRef.current) {
      await document.exitFullscreen()
    } else {
      await conteneurRef.current.requestFullscreen()
    }
  }

  return (
    <div
      ref={conteneurRef}
      className={`ecran-cuisine ${pleinEcran ? 'ecran-cuisine-plein' : ''}`}
    >
      <header className="ecran-entete">
        <div>
          <h1 className="ecran-titre">Repas à préparer · 7 prochains jours</h1>
          <p className="ecran-sous">Cafétéria CROUS · Campus du Pelvoux</p>
        </div>

        <button
          type="button"
          className="bouton-secondaire"
          onClick={() => {
            void basculerPleinEcran()
          }}
        >
          <IconePleinEcran taille={15} />
          {pleinEcran ? 'Quitter plein écran' : 'Plein écran'}
        </button>
      </header>

      {erreur && (
        <div className="bandeau-api-erreur" role="alert">
          Impossible de charger les prédictions ({erreur}).
        </div>
      )}

      {chargement ? (
        <div className="ecran-etat">Chargement des prédictions…</div>
      ) : septJours.length === 0 ? (
        <div className="ecran-etat">Aucune prédiction disponible.</div>
      ) : (
        <section className="ecran-grille" aria-label="Prédictions sur 7 jours">
          {septJours.map((d, idx) => {
            const estProchain = idx === 0
            return (
              <article
                key={d.date}
                className={`ecran-carte ${estProchain ? 'ecran-carte-prochain' : ''}`}
              >
                <div className="ecran-carte-haut">
                  <span className="ecran-jour">{d.jour}</span>
                  {estProchain && (
                    <span className="pill pill-violet">
                      {d.date === dateAujourdhui ? 'Aujourd’hui' : 'Prochain'}
                    </span>
                  )}
                </div>

                <div className="ecran-date">{majuscule(formatCourt(d.date))}</div>

                <div className="ecran-chiffre">
                  <strong>{d.estOuvert ? nombreFr(d.repasPredits) : 'Fermé'}</strong>
                  {d.estOuvert && <span>repas à préparer</span>}
                </div>

                {d.estOuvert && (
                  <p className="ecran-effectif">
                    Effectif : <strong>{nombreFr(d.effectifEstime)}</strong> étudiants
                  </p>
                )}
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}

export default EcranCuisinePage
