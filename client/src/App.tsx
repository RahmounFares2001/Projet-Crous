import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import {
  basculerFormuleApi,
  chargerFormules,
  creerFormuleApi,
  MODE_MOCK,
  modifierFormuleApi,
  supprimerFormuleApi,
} from './api/crousApi'
import AccueilPage from './pages/AccueilPage'
import CalendrierPage from './pages/CalendrierPage'
import EcranCuisinePage from './pages/EcranCuisinePage'
import ModelePage from './pages/ModelePage'
import NotFoundPage from './pages/NotFoundPage'
import PrevisionsPage from './pages/PrevisionsPage'
import FormulesPage from './components/FormulesPage'
import Layout from './components/Layout'
import VentesPage from './components/VentesPage'
import { PrevisionsProvider } from './context/PrevisionsProvider'
import { FORMULES_INITIALES } from './data/mockFormules'
import type { FormuleRepas } from './types/crous'
import './App.css'

interface FormulesRouteProps {
  mode: 'formules' | 'nouvelle-formule'
  edition?: boolean
  formules: FormuleRepas[]
  chargement: boolean
  erreur: string | null
  onEffacerErreur: () => void
  onSauvegarder: (f: FormuleRepas) => Promise<FormuleRepas | null>
  onBasculer: (id: string) => Promise<void>
  onDupliquer: (f: FormuleRepas) => Promise<void>
  onSupprimer: (id: string) => Promise<void>
}

function FormulesRoute({
  mode,
  edition = false,
  formules,
  chargement,
  erreur,
  onEffacerErreur,
  onSauvegarder,
  onBasculer,
  onDupliquer,
  onSupprimer,
}: FormulesRouteProps) {
  const navigate = useNavigate()
  const { id } = useParams()
  const formuleEnEdition = edition ? (formules.find((f) => f.id === id) ?? null) : null

  if (edition && !formuleEnEdition) {
    return chargement ? (
      <p className="page-sous-titre">Chargement de la formule…</p>
    ) : (
      <Navigate to="/formules" replace />
    )
  }

  return (
    <FormulesPage
      mode={mode}
      formules={formules}
      formuleEnEdition={formuleEnEdition}
      chargement={chargement}
      erreurApi={erreur}
      isMock={MODE_MOCK}
      onEffacerErreur={onEffacerErreur}
      onAllerNouvelleFormule={() => navigate('/formules/nouvelle')}
      onModifierFormule={(f) => navigate(`/formules/${encodeURIComponent(f.id)}/modifier`)}
      onRetourCatalogue={() => navigate('/formules')}
      onSauvegarderFormule={async (f) => {
        const resultat = await onSauvegarder(f)
        if (resultat) navigate('/formules')
        return resultat
      }}
      onBasculerStatut={(fid) => {
        void onBasculer(fid)
      }}
      onDupliquerFormule={(f) => {
        void onDupliquer(f)
      }}
      onSupprimerFormule={(fid) => {
        void onSupprimer(fid)
      }}
    />
  )
}

function App() {
  const [formules, setFormules] = useState<FormuleRepas[]>(
    MODE_MOCK ? FORMULES_INITIALES : [],
  )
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

  async function sauvegarderFormule(formule: FormuleRepas): Promise<FormuleRepas | null> {
    setErreurFormules(null)
    if (MODE_MOCK) {
      setFormules((courantes) => {
        const existe = courantes.some((f) => f.id === formule.id)
        return existe
          ? courantes.map((f) => (f.id === formule.id ? formule : f))
          : [formule, ...courantes]
      })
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
      setFormules((courantes) => courantes.map((f) => (f.id === id ? updated : f)))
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
      menu: { ...formule.menu, extras: [...formule.menu.extras] },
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

  const propsFormules = {
    formules,
    chargement: chargementFormules,
    erreur: erreurFormules,
    onEffacerErreur: () => setErreurFormules(null),
    onSauvegarder: sauvegarderFormule,
    onBasculer: basculerStatutFormule,
    onDupliquer: dupliquerFormule,
    onSupprimer: supprimerFormule,
  }

  return (
    <PrevisionsProvider>
      <Routes>
        <Route element={<Layout nbFormules={formules.length} />}>
          <Route index element={<AccueilPage />} />
          <Route path="ecran" element={<EcranCuisinePage />} />
          <Route path="previsions" element={<PrevisionsPage />} />
          <Route path="calendrier" element={<CalendrierPage />} />
          <Route path="modele" element={<ModelePage />} />
          <Route path="ventes" element={<VentesPage />} />
          <Route
            path="formules"
            element={<FormulesRoute mode="formules" {...propsFormules} />}
          />
          <Route
            path="formules/nouvelle"
            element={<FormulesRoute mode="nouvelle-formule" {...propsFormules} />}
          />
          <Route
            path="formules/:id/modifier"
            element={<FormulesRoute mode="nouvelle-formule" edition {...propsFormules} />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </PrevisionsProvider>
  )
}

export default App
