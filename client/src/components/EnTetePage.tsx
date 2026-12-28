import type { ReactNode } from 'react'
import './EnTetePage.css'

interface Props {
  titre: string
  sousTitre?: string
  surtitre?: string
  actions?: ReactNode
}

function EnTetePage({ titre, sousTitre, actions }: Props) {
  return (
    <header className="entete-page">
      <div className="entete-page-textes">
        <h1 className="entete-page-titre">{titre}</h1>
        {sousTitre && <p className="entete-page-sous">{sousTitre}</p>}
      </div>
      {actions && <div className="entete-page-actions">{actions}</div>}
    </header>
  )
}

export default EnTetePage
