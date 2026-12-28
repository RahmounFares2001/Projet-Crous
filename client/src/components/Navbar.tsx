import type { PageActive } from '../types/crous'
import './Navbar.css'

interface Props {
  pageActive: PageActive
  nbFormules: number
  onChangerPage: (page: PageActive) => void
  onOuvrirAjoutFormule: () => void
}

function Navbar({
  pageActive,
  nbFormules,
  onChangerPage,
  onOuvrirAjoutFormule,
}: Props) {
  const estSurFormules = pageActive === 'formules' || pageActive === 'nouvelle-formule'

  return (
    <header className="navbar">
      <div className="navbar-interieur">
        <button
          type="button"
          className="navbar-marque"
          onClick={() => onChangerPage('dashboard')}
        >
          <span className="navbar-logo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
              <path
                d="M4 11h16M6 11a6 6 0 0 0 12 0M8 19h8M12 17v2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="navbar-titre">CROUS Pelvoux</span>
        </button>

        <nav className="navbar-nav" aria-label="Navigation principale">
          <button
            type="button"
            className={`nav-bouton ${pageActive === 'dashboard' ? 'nav-bouton-actif' : ''}`}
            onClick={() => onChangerPage('dashboard')}
          >
            Prédictions
          </button>

          <button
            type="button"
            className={`nav-bouton ${estSurFormules ? 'nav-bouton-actif' : ''}`}
            onClick={() => onChangerPage('formules')}
          >
            Formules & Menus
            <span className="nav-compteur">{nbFormules}</span>
          </button>

          <button
            type="button"
            className={`nav-bouton ${pageActive === 'ventes' ? 'nav-bouton-actif' : ''}`}
            onClick={() => onChangerPage('ventes')}
          >
            Ventes réelles
          </button>
        </nav>

        <button
          type="button"
          className="bouton"
          onClick={onOuvrirAjoutFormule}
        >
          + Nouvelle formule
        </button>
      </div>
    </header>
  )
}

export default Navbar
