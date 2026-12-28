import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  IconeAccueil,
  IconeCalendrier,
  IconeChevronBas,
  IconeEcran,
  IconeGraphique,
  IconeModele,
  IconePlat,
  IconeVentes,
} from './Icones'
import './Navbar.css'

interface Props {
  nbFormules: number
  reduite: boolean
}

interface Item {
  chemin: string
  label: string
  court: string
  icone: ReactNode
  fin?: boolean
  compteur?: number
}

function Navbar({ nbFormules, reduite }: Props) {
  const [overviewOuvert, setOverviewOuvert] = useState(true)
  const [gestionOuvert, setGestionOuvert] = useState(true)

  const overview: Item[] = [
    { chemin: '/', label: 'Vue globale', court: 'Accueil', icone: <IconeAccueil taille={18} />, fin: true },
    { chemin: '/ecran', label: 'Écran Cafétéria', court: 'Cafétéria', icone: <IconeEcran taille={18} /> },
    { chemin: '/previsions', label: 'Prévisions repas', court: 'Prévisions', icone: <IconeGraphique taille={18} /> },
    { chemin: '/calendrier', label: 'Calendrier', court: 'Calendrier', icone: <IconeCalendrier taille={18} /> },
  ]

  const gestion: Item[] = [
    {
      chemin: '/formules',
      label: 'Formules & Menus',
      court: 'Formules',
      icone: <IconePlat taille={18} />,
      compteur: nbFormules,
    },
    { chemin: '/ventes', label: 'Ventes réelles', court: 'Ventes', icone: <IconeVentes taille={18} /> },
    { chemin: '/modele', label: 'Modèle IA', court: 'Modèle', icone: <IconeModele taille={18} /> },
  ]

  function rendreLien(item: Item) {
    return (
      <NavLink
        key={item.chemin}
        to={item.chemin}
        end={item.fin}
        title={reduite ? item.label : undefined}
        className={({ isActive }) =>
          `sidebar-lien ${isActive ? 'sidebar-lien-actif' : ''}`
        }
      >
        <span className="sidebar-icone">{item.icone}</span>
        <span className="sidebar-libelle">
          <span className="libelle-long">{item.label}</span>
          <span className="libelle-court">{item.court}</span>
        </span>
        {item.compteur !== undefined && (
          <span className="sidebar-compteur">{item.compteur}</span>
        )}
      </NavLink>
    )
  }

  return (
    <aside className={`sidebar ${reduite ? 'sidebar-reduite' : ''}`}>
      <div className="sidebar-entete">
        <Link to="/" className="sidebar-marque" aria-label="Accueil CROUS Pelvoux">
          <span className="sidebar-marque-texte">
            <strong>CROUS Pelvoux</strong>
          </span>
          <span className="sidebar-marque-court" aria-hidden="true">
            CP
          </span>
        </Link>
      </div>

      <nav className="sidebar-nav" aria-label="Navigation principale">
        <div className="sidebar-groupe">
          <button
            type="button"
            className="sidebar-section-btn"
            onClick={() => setOverviewOuvert((o) => !o)}
            aria-expanded={overviewOuvert}
          >
            <span>OVERVIEW</span>
            <span className={`sidebar-section-chevron ${overviewOuvert ? 'ouvert' : ''}`}>
              <IconeChevronBas taille={14} />
            </span>
          </button>
          {(overviewOuvert || reduite) && (
            <div className="sidebar-groupe-items">{overview.map(rendreLien)}</div>
          )}
        </div>

        <div className="sidebar-groupe">
          <button
            type="button"
            className="sidebar-section-btn"
            onClick={() => setGestionOuvert((o) => !o)}
            aria-expanded={gestionOuvert}
          >
            <span>GESTION</span>
            <span className={`sidebar-section-chevron ${gestionOuvert ? 'ouvert' : ''}`}>
              <IconeChevronBas taille={14} />
            </span>
          </button>
          {(gestionOuvert || reduite) && (
            <div className="sidebar-groupe-items">{gestion.map(rendreLien)}</div>
          )}
        </div>
      </nav>
    </aside>
  )
}

export default Navbar
