import { useState } from 'react'
import DashboardPredictions from './components/DashboardPredictions'
import FormulesPage from './components/FormulesPage'
import Navbar from './components/Navbar'
import { FORMULES_INITIALES } from './data/mockFormules'
import type { FormuleRepas, PageActive } from './types/crous'
import './App.css'

function App() {
  const [pageActive, setPageActive] = useState<PageActive>('dashboard')
  const [formules, setFormules] = useState<FormuleRepas[]>(FORMULES_INITIALES)
  const [formuleEnEdition, setFormuleEnEdition] = useState<FormuleRepas | null>(null)

  function ouvrirNouvelleFormule() {
    setFormuleEnEdition(null)
    setPageActive('nouvelle-formule')
  }

  function ouvrirEditionFormule(formule: FormuleRepas) {
    setFormuleEnEdition(formule)
    setPageActive('nouvelle-formule')
  }

  function sauvegarderFormule(formule: FormuleRepas) {
    setFormules((courantes) => {
      const existe = courantes.some((f) => f.id === formule.id)
      if (existe) {
        return courantes.map((f) => (f.id === formule.id ? formule : f))
      }
      return [formule, ...courantes]
    })
    setFormuleEnEdition(null)
    setPageActive('formules')
  }

  function basculerStatutFormule(id: string) {
    setFormules((courantes) =>
      courantes.map((f) => (f.id === id ? { ...f, active: !f.active } : f)),
    )
  }

  function dupliquerFormule(formule: FormuleRepas) {
    const copie: FormuleRepas = {
      ...formule,
      id: `formule-${Date.now()}`,
      nom: `${formule.nom} (copie)`,
      active: false,
      joursDisponibles: [...formule.joursDisponibles],
      tags: [...formule.tags],
      menu: {
        ...formule.menu,
        extras: [...formule.menu.extras],
      },
    }
    setFormules((courantes) => [copie, ...courantes])
  }

  function supprimerFormule(id: string) {
    setFormules((courantes) => courantes.filter((f) => f.id !== id))
  }

  return (
    <div className="app-shell">
      <Navbar
        pageActive={pageActive}
        nbFormules={formules.length}
        onChangerPage={(page) => {
          if (page !== 'nouvelle-formule') setFormuleEnEdition(null)
          setPageActive(page)
        }}
        onOuvrirAjoutFormule={ouvrirNouvelleFormule}
      />

      <main className="page-principale">
        {pageActive === 'dashboard' ? (
          <DashboardPredictions />
        ) : (
          <FormulesPage
            mode={pageActive}
            formules={formules}
            formuleEnEdition={formuleEnEdition}
            onAllerNouvelleFormule={ouvrirNouvelleFormule}
            onModifierFormule={ouvrirEditionFormule}
            onRetourCatalogue={() => {
              setFormuleEnEdition(null)
              setPageActive('formules')
            }}
            onSauvegarderFormule={sauvegarderFormule}
            onBasculerStatut={basculerStatutFormule}
            onDupliquerFormule={dupliquerFormule}
            onSupprimerFormule={supprimerFormule}
          />
        )}
      </main>

      <footer className="pied-page">
        <div className="pied-page-interieur">
          <span>Cafétéria CROUS · UFR ST · Campus du Pelvoux</span>
          <span>Interface UI uniquement · Données de démonstration locales</span>
        </div>
      </footer>
    </div>
  )
}

export default App
