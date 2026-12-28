import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { IconeAccueil, IconeRecherche, IconeSidebarToggle } from './Icones'
import Navbar from './Navbar'

const CLE_STOCKAGE = 'crous-sidebar-reduite'

interface Props {
  nbFormules: number
}

const ROUTES_PALETTE = [
  { path: '/', section: 'Overview', label: 'Vue globale', desc: 'KPI, courbes et répartition' },
  { path: '/ecran', section: 'Overview', label: 'Écran Cafétéria', desc: 'Affichage cafétéria simple sur 1 écran' },
  { path: '/previsions', section: 'Overview', label: 'Prévisions repas', desc: 'Filtres, graphique et tableau' },
  { path: '/calendrier', section: 'Overview', label: 'Calendrier', desc: 'Vue mensuelle et contexte' },
  { path: '/formules', section: 'Gestion', label: 'Formules & Menus', desc: 'Catalogue des menus CROUS' },
  { path: '/formules/nouvelle', section: 'Gestion', label: 'Nouvelle formule', desc: 'Créer une formule repas' },
  { path: '/ventes', section: 'Gestion', label: 'Ventes réelles', desc: 'Import Excel/CSV et saisie' },
  { path: '/modele', section: 'Gestion', label: 'Modèle IA', desc: 'LightGBM, MAE et runs' },
]

function trouverFilAriane(pathname: string): { section: string; page: string } {
  if (pathname === '/') return { section: 'Overview', page: 'Vue globale' }
  if (pathname.startsWith('/ecran')) return { section: 'Overview', page: 'Écran Cafétéria' }
  if (pathname.startsWith('/previsions')) return { section: 'Overview', page: 'Prévisions repas' }
  if (pathname.startsWith('/calendrier')) return { section: 'Overview', page: 'Calendrier' }
  if (pathname === '/formules/nouvelle') return { section: 'Gestion', page: 'Nouvelle formule' }
  if (pathname.startsWith('/formules') && pathname.endsWith('/modifier')) {
    return { section: 'Gestion', page: 'Modifier la formule' }
  }
  if (pathname.startsWith('/formules')) return { section: 'Gestion', page: 'Formules & Menus' }
  if (pathname.startsWith('/ventes')) return { section: 'Gestion', page: 'Ventes réelles' }
  if (pathname.startsWith('/modele')) return { section: 'Gestion', page: 'Modèle IA' }
  return { section: 'CROUS', page: 'Page' }
}

function Layout({ nbFormules }: Props) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [reduite, setReduite] = useState<boolean>(
    () => localStorage.getItem(CLE_STOCKAGE) === '1',
  )
  const [paletteOuverte, setPaletteOuverte] = useState(false)
  const [recherche, setRecherche] = useState('')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOuverte((o) => !o)
        setRecherche('')
      } else if (e.key === 'Escape') {
        setPaletteOuverte(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function basculer() {
    setReduite((courante) => {
      localStorage.setItem(CLE_STOCKAGE, courante ? '0' : '1')
      return !courante
    })
  }

  const ariane = trouverFilAriane(pathname)
  const q = recherche.trim().toLowerCase()
  const resultats = ROUTES_PALETTE.filter(
    (r) =>
      !q ||
      r.label.toLowerCase().includes(q) ||
      r.desc.toLowerCase().includes(q) ||
      r.section.toLowerCase().includes(q),
  )

  return (
    <div className="app-shell">
      <Navbar nbFormules={nbFormules} reduite={reduite} />

      <div className="app-contenu">
        <header className="topbar">
          <div className="topbar-gauche">
            <button
              type="button"
              className="topbar-toggle"
              onClick={basculer}
              aria-label={reduite ? 'Déplier le menu' : 'Replier le menu'}
              title={reduite ? 'Déplier le menu' : 'Replier le menu'}
            >
              <IconeSidebarToggle taille={16} />
            </button>

            <nav className="breadcrumb" aria-label="Fil d’Ariane">
              <Link to="/" className="breadcrumb-lien" aria-label="Accueil">
                <IconeAccueil taille={15} />
              </Link>
              <span className="breadcrumb-sep">›</span>
              <span>{ariane.section}</span>
              <span className="breadcrumb-sep">›</span>
              <span className="breadcrumb-actif">{ariane.page}</span>
            </nav>
          </div>

          <div className="topbar-droite">
            <button
              type="button"
              className="topbar-recherche-btn"
              onClick={() => {
                setPaletteOuverte(true)
                setRecherche('')
              }}
            >
              <IconeRecherche taille={15} />
              <span className="topbar-recherche-texte">Rechercher ou aller à…</span>
              <kbd className="topbar-kbd">Ctrl K</kbd>
            </button>

            <div className="topbar-profil">
              <span className="topbar-avatar" aria-hidden="true">CP</span>
              <div className="topbar-profil-info">
                <strong>CROUS Pelvoux</strong>
                <small>UFR ST · Évry</small>
              </div>
            </div>
          </div>
        </header>

        <main className="page-principale" key={pathname}>
          <Outlet />
        </main>

        <footer className="pied-page">
          <div className="pied-page-interieur">
            <span>Cafétéria CROUS · UFR ST · Campus du Pelvoux</span>
          </div>
        </footer>
      </div>

      {paletteOuverte && (
        <div
          className="palette-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation rapide"
          onClick={() => setPaletteOuverte(false)}
        >
          <div className="palette-boite" onClick={(e) => e.stopPropagation()}>
            <div className="palette-input-row">
              <IconeRecherche taille={16} />
              <input
                type="search"
                autoFocus
                className="palette-input"
                placeholder="Aller à une page…"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
              />
            </div>
            <ul className="palette-liste">
              {resultats.map((r) => (
                <li key={r.path}>
                  <button
                    type="button"
                    className="palette-item"
                    onClick={() => {
                      navigate(r.path)
                      setPaletteOuverte(false)
                    }}
                  >
                    <span>{r.label}</span>
                    <small>{r.desc}</small>
                  </button>
                </li>
              ))}
              {resultats.length === 0 && (
                <li className="palette-item">
                  <small>Aucun résultat pour « {recherche} »</small>
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

export default Layout
