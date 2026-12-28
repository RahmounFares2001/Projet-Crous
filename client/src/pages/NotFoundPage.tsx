import { Link } from 'react-router-dom'
import './NotFoundPage.css'

function NotFoundPage() {
  return (
    <div className="introuvable">
      <span className="introuvable-code">404</span>
      <h1 className="carte-titre">Page introuvable</h1>
      <p className="page-sous-titre">
        Cette page n’existe pas ou a été déplacée.
      </p>
      <Link to="/" className="bouton">Retour à l’accueil</Link>
    </div>
  )
}

export default NotFoundPage
