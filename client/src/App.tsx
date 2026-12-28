import { useEffect, useState } from 'react'
import {
  basculerFormuleApi,
  chargerFormules,
  creerFormuleApi,
  MODE_MOCK,
  modifierFormuleApi,
  supprimerFormuleApi,
} from './api/crousApi'
import DashboardPredictions from './components/DashboardPredictions'
import FormulesPage from './components/FormulesPage'
import Navbar from './components/Navbar'
import VentesPage from './components/VentesPage'
import { FORMULES_INITIALES } from './data/mockFormules'
import type { FormuleRepas, PageActive } from './types/crous'
import './App.css'

function App() {
  const [pageActive, setPageActive] = useState<PageActive>('dashboard')
  const [formules, setFormules] = useState<FormuleRepas[]>(
    MODE_MOCK ? FORMULES_INITIALES : [],
  )
  const [formuleEnEdition, setFormuleEnEdition] = useState<FormuleRepas | null>(null)
  const [chargementFormules, setChargementFormules] = useState<boolean>(!MODE_MOCK)
  const [erreurFormules, setErreurFormules] = useState<string | null>(null)

  useEffect(() => {
    if (MODE_MOCK) return
    let actif = true
    chargerFormules()
      .then((liste) => {
        if (!actif) return
        setFormules(liste)
        setErreurFormules(null)
      })
      .catch((err) => {
        if (!actif) return
        setErreurFormules(
          err instanceof Error ? err.message : 'Impossible de charger les formules',
        )
      })
      .finally(() => {
        if (actif) setChargementFormules(false)
      })
    return () => {
      actif = false
    }
  }, [])

  function ouvrirNouvelleFormule() {
    setFormuleEnEdition(null)
    setPageActive('nouvelle-formule')
  }

  function ouvrirEditionFormule(formule: FormuleRepas) {
    setFormuleEnEdition(formule)
    setPageActive('nouvelle-formule')
  }

  async function sauvegarderFormule(formule: FormuleRepas): Promise<FormuleRepas | null> {
    setErreurFormules(null)
    if (MODE_MOCK) {
      setFormules((courantes) => {
        const existe = courantes.some((f) => f.id === formule.id)
        if (existe) {
          return courantes.map((f) => (f.id === formule.id ? formule : f))
        }
        return [formule, ...courantes]
      })
      setFormuleEnEdition(null)
      setPageActive('formules')
      return formule
    }

    try {
      const existe = formules.some((f) => f.id === formule.id)
      const resultat = existe
        ? await modifierFormuleApi(formule)
        : await creerFormuleApi(formule)

      setFormules((courantes) =>
        existe
          ? courantes.map((f) => (f.id === resultat.id ? resultat : f))
          : [resultat, ...courantes],
      )
      setFormuleEnEdition(null)
      setPageActive('formules')
      return resultat
    } catch (err) {
      setErreurFormules(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde de la formule',
      )
      return null
    }
  }

  async function basculerStatutFormule(id: string): Promise<void> {
    setErreurFormules(null)
    if (MODE_MOCK) {
      setFormules((courantes) =>
        courantes.map((f) => (f.id === id ? { ...f, active: !f.active } : f)),
      )
      return
    }

    try {
      const updated = await basculerFormuleApi(id)
      setFormules((courantes) =>
        courantes.map((f) => (f.id === id ? updated : f)),
      )
    } catch (err) {
      setErreurFormules(
        err instanceof Error ? err.message : 'Impossible de changer le statut',
      )
    }
  }

  async function dupliquerFormule(formule: FormuleRepas): Promise<void> {
    setErreurFormules(null)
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

    if (MODE_MOCK) {
      setFormules((courantes) => [copie, ...courantes])
      return
    }

    try {
      const created = await creerFormuleApi(copie)
      setFormules((courantes) => [created, ...courantes])
    } catch (err) {
      setErreurFormules(
        err instanceof Error ? err.message : 'Impossible de dupliquer la formule',
      )
    }
  }

  async function supprimerFormule(id: string): Promise<void> {
    setErreurFormules(null)
    if (!MODE_MOCK) {
      try {
        await supprimerFormuleApi(id)
      } catch (err) {
        setErreurFormules(
          err instanceof Error ? err.message : 'Impossible de supprimer la formule',
        )
        return
      }
    }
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
        ) : pageActive === 'ventes' ? (
          <VentesPage />
        ) : (
          <FormulesPage
            mode={pageActive}
            formules={formules}
            formuleEnEdition={formuleEnEdition}
            chargement={chargementFormules}
            erreurApi={erreurFormules}
            isMock={MODE_MOCK}
            onEffacerErreur={() => setErreurFormules(null)}
            onAllerNouvelleFormule={ouvrirNouvelleFormule}
            onModifierFormule={ouvrirEditionFormule}
            onRetourCatalogue={() => {
              setFormuleEnEdition(null)
              setPageActive('formules')
            }}
            onSauvegarderFormule={sauvegarderFormule}
            onBasculerStatut={(id) => {
              void basculerStatutFormule(id)
            }}
            onDupliquerFormule={(f) => {
              void dupliquerFormule(f)
            }}
            onSupprimerFormule={(id) => {
              void supprimerFormule(id)
            }}
          />
        )}
      </main>

      <footer className="pied-page">
        <div className="pied-page-interieur">
          <span>Cafétéria CROUS · UFR ST · Campus du Pelvoux</span>
          <span>
            {MODE_MOCK
              ? 'Interface UI · Données de démonstration locales'
              : 'Connecté au serveur NestJS · PostgreSQL'}
          </span>
        </div>
      </footer>
    </div>
  )
}

export default App
