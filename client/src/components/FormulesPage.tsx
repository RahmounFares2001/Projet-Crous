import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { CategorieFormule, FormuleRepas, PageActive } from '../types/crous'
import EnTetePage from './EnTetePage'
import { IconePlat, IconePlus, IconeRecherche } from './Icones'
import '../pages/PrevisionsPage.css'
import './FormulesPage.css'

interface Props {
  mode: Extract<PageActive, 'formules' | 'nouvelle-formule'>
  formules: FormuleRepas[]
  formuleEnEdition: FormuleRepas | null
  chargement?: boolean
  erreurApi?: string | null
  isMock?: boolean
  onEffacerErreur?: () => void
  onAllerNouvelleFormule: () => void
  onModifierFormule: (formule: FormuleRepas) => void
  onRetourCatalogue: () => void
  onSauvegarderFormule: (formule: FormuleRepas) => Promise<FormuleRepas | null>
  onBasculerStatut: (id: string) => void
  onDupliquerFormule: (formule: FormuleRepas) => void
  onSupprimerFormule: (id: string) => void
}

const CATEGORIES: CategorieFormule[] = [
  'Boursier 1 €',
  'Classique',
  'Végétarien',
  'Express',
]

const JOURS_DISPO = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

function classeCategorie(cat: CategorieFormule): string {
  if (cat === 'Boursier 1 €') return 'cat-violet'
  if (cat === 'Végétarien') return 'cat-green'
  if (cat === 'Express') return 'cat-amber'
  return 'cat-blue'
}

function creerBrouillonInitial(edition: FormuleRepas | null): FormuleRepas {
  if (edition) {
    return {
      ...edition,
      joursDisponibles: [...edition.joursDisponibles],
      tags: [...edition.tags],
      menu: {
        ...edition.menu,
        extras: [...edition.menu.extras],
      },
    }
  }
  return {
    id: `formule-${Date.now()}`,
    nom: '',
    categorie: 'Boursier 1 €',
    prix: '1,00 €',
    description: '',
    active: true,
    joursDisponibles: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'],
    tags: [],
    menu: {
      entree: '',
      platPrincipal: '',
      accompagnement: '',
      dessert: '',
      boisson: 'Eau fraîche & pain',
      extras: [],
    },
  }
}

function FormulesPage({
  mode,
  formules,
  formuleEnEdition,
  chargement = false,
  erreurApi = null,
  isMock = false,
  onEffacerErreur,
  onAllerNouvelleFormule,
  onModifierFormule,
  onRetourCatalogue,
  onSauvegarderFormule,
  onBasculerStatut,
  onDupliquerFormule,
  onSupprimerFormule,
}: Props) {
  const [recherche, setRecherche] = useState('')
  const [categorieFiltre, setCategorieFiltre] = useState<'Toutes' | CategorieFormule>('Toutes')
  const [noticeUi, setNoticeUi] = useState<string | null>(null)

  const [brouillon, setBrouillon] = useState<FormuleRepas>(() =>
    creerBrouillonInitial(formuleEnEdition),
  )
  const [nouvelExtra, setNouvelExtra] = useState('')
  const [erreurForm, setErreurForm] = useState<string | null>(null)
  const [enCoursEnvoi, setEnCoursEnvoi] = useState(false)
  const [cleEdition, setCleEdition] = useState<string>(
    `${mode}-${formuleEnEdition?.id ?? 'new'}`,
  )

  const cleCourante = `${mode}-${formuleEnEdition?.id ?? 'new'}`
  if (cleCourante !== cleEdition) {
    setCleEdition(cleCourante)
    setBrouillon(creerBrouillonInitial(formuleEnEdition))
    setNouvelExtra('')
    setErreurForm(null)
  }

  const formulesFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return formules.filter((f) => {
      if (categorieFiltre !== 'Toutes' && f.categorie !== categorieFiltre) return false
      if (!q) return true
      const texte = [
        f.nom,
        f.description,
        f.categorie,
        f.menu.entree,
        f.menu.platPrincipal,
        f.menu.accompagnement,
        f.menu.dessert,
      ]
        .join(' ')
        .toLowerCase()
      return texte.includes(q)
    })
  }, [formules, recherche, categorieFiltre])

  function basculerJourBrouillon(jour: string) {
    const present = brouillon.joursDisponibles.includes(jour)
    setBrouillon({
      ...brouillon,
      joursDisponibles: present
        ? brouillon.joursDisponibles.filter((j) => j !== jour)
        : [...brouillon.joursDisponibles, jour],
    })
  }

  function ajouterExtraMenu() {
    const propre = nouvelExtra.trim()
    if (!propre) return
    setBrouillon({
      ...brouillon,
      menu: {
        ...brouillon.menu,
        extras: [...brouillon.menu.extras, propre],
      },
    })
    setNouvelExtra('')
  }

  function supprimerExtraMenu(index: number) {
    setBrouillon({
      ...brouillon,
      menu: {
        ...brouillon.menu,
        extras: brouillon.menu.extras.filter((_, idx) => idx !== index),
      },
    })
  }

  async function soumettreFormule(e: FormEvent) {
    e.preventDefault()
    if (enCoursEnvoi) return
    if (!brouillon.nom.trim()) {
      setErreurForm('Indiquez un nom pour la formule.')
      return
    }
    if (!brouillon.menu.platPrincipal.trim()) {
      setErreurForm('Indiquez au moins un plat principal dans le menu.')
      return
    }

    const formuleFinalisee: FormuleRepas = {
      ...brouillon,
      nom: brouillon.nom.trim(),
      prix: brouillon.prix.trim() || '1,00 €',
      description:
        brouillon.description.trim() || 'Formule CROUS avec menu dédié.',
      menu: {
        entree: brouillon.menu.entree.trim() || 'Entrée du jour',
        platPrincipal: brouillon.menu.platPrincipal.trim(),
        accompagnement:
          brouillon.menu.accompagnement.trim() || 'Accompagnement de saison',
        dessert: brouillon.menu.dessert.trim() || 'Dessert au choix',
        boisson: brouillon.menu.boisson.trim() || 'Eau fraîche',
        extras: brouillon.menu.extras,
      },
    }

    setEnCoursEnvoi(true)
    setErreurForm(null)
    const saved = await onSauvegarderFormule(formuleFinalisee)
    setEnCoursEnvoi(false)
    if (!saved) {
      setErreurForm('Échec de l’enregistrement côté serveur.')
      return
    }

    setNoticeUi(
      formuleEnEdition
        ? `Formule « ${saved.nom} » mise à jour${isMock ? ' (aperçu)' : ''}.`
        : `Formule « ${saved.nom} » ajoutée${isMock ? ' (aperçu)' : ''}.`,
    )
  }

  return (
    <div className="page-colonne">
      <EnTetePage
        titre="Formules & Menus"
        sousTitre="Organisez le catalogue des formules CROUS et leur composition dédiée."
        actions={
          <button
            type="button"
            className="bouton"
            onClick={onAllerNouvelleFormule}
          >
            <IconePlus taille={16} />
            Nouvelle formule
          </button>
        }
      />

      {erreurApi && (
        <div className="bandeau-api-erreur formules-bandeau" role="alert">
          <span>Erreur serveur : {erreurApi}</span>
          {onEffacerErreur && (
            <button
              type="button"
              className="bandeau-fermer"
              onClick={onEffacerErreur}
              aria-label="Fermer"
            >
              ×
            </button>
          )}
        </div>
      )}

      {noticeUi && (
        <div className="formules-notice" role="status">
          <span>{noticeUi}</span>
          <button
            type="button"
            className="bandeau-fermer"
            onClick={() => setNoticeUi(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      {/* Search + Category filter bar (Asil Orders/Categories toolbar) */}
      <div className="formules-toolbar">
        <div className="formules-search-box">
          <IconeRecherche taille={15} />
          <input
            type="search"
            placeholder="Rechercher une formule ou un plat…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>

        <select
          className="select-epure"
          aria-label="Filtrer par catégorie"
          value={categorieFiltre}
          onChange={(e) =>
            setCategorieFiltre(e.target.value as 'Toutes' | CategorieFormule)
          }
        >
          <option value="Toutes">Toutes les catégories ({formules.length})</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {chargement ? (
        <p className="carte-sous-titre">Chargement des formules…</p>
      ) : formulesFiltrees.length === 0 ? (
        <div className="carte formules-vide">
          <h2 className="carte-titre">Aucune formule trouvée</h2>
          <p className="carte-sous-titre">
            {formules.length === 0
              ? 'Créez votre première formule repas avec son menu dédié.'
              : 'Aucune formule ne correspond à votre recherche.'}
          </p>
          <button type="button" className="bouton" onClick={onAllerNouvelleFormule}>
            <IconePlus taille={15} />
            Créer une formule
          </button>
        </div>
      ) : (
        /* 3-column Asil Categories grid (Screenshot #7) */
        <section className="formules-grille" aria-label="Catalogue des formules">
          {formulesFiltrees.map((f) => (
            <article key={f.id} className="carte formule-card">
              <div className="formule-card-top">
                <span className={`formule-card-icone ${classeCategorie(f.categorie)}`}>
                  <IconePlat taille={18} />
                </span>
                <div className="formule-card-titres">
                  <h3>{f.nom}</h3>
                  <span>
                    {f.categorie} · {f.prix}
                  </span>
                </div>
              </div>

              <p className="formule-card-desc">
                {f.description || 'Menu complet servi au restaurant universitaire.'}
              </p>

              <dl className="formule-card-metrics">
                <div>
                  <dt>Plat principal</dt>
                  <dd>{f.menu.platPrincipal}</dd>
                </div>
                <div>
                  <dt>Entrée · Dessert</dt>
                  <dd>
                    {f.menu.entree} / {f.menu.dessert}
                  </dd>
                </div>
                <div>
                  <dt>Jours</dt>
                  <dd>{f.joursDisponibles.join(', ') || '—'}</dd>
                </div>
              </dl>

              <div className="formule-card-footer">
                <button
                  type="button"
                  className={`pill pill-dot formule-toggle-pill ${f.active ? 'pill-green' : 'pill-muted'}`}
                  onClick={() => onBasculerStatut(f.id)}
                  title="Cliquer pour activer / désactiver"
                >
                  {f.active ? 'Active' : 'Inactive'}
                </button>

                <div className="formule-card-actions">
                  <button
                    type="button"
                    className="formule-action-btn"
                    onClick={() => onModifierFormule(f)}
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    className="formule-action-btn"
                    onClick={() => onDupliquerFormule(f)}
                  >
                    Dupliquer
                  </button>
                  <button
                    type="button"
                    className="formule-action-btn formule-action-danger"
                    onClick={() => onSupprimerFormule(f.id)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Asil Blurred Modal for Add / Edit Formula (Screenshot #8) */}
      {mode === 'nouvelle-formule' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={formuleEnEdition ? 'Modifier la formule' : 'Nouvelle formule'}
          onClick={onRetourCatalogue}
        >
          <div className="modal-boite" onClick={(e) => e.stopPropagation()}>
            <div className="modal-entete">
              <div>
                <h2 className="modal-titre">
                  {formuleEnEdition ? `Modifier : ${formuleEnEdition.nom}` : 'Nouvelle formule'}
                </h2>
                <p className="modal-sous-titre">
                  Définissez les informations de la formule et composez son menu dédié.
                </p>
              </div>
              <button
                type="button"
                className="modal-fermer"
                onClick={onRetourCatalogue}
                aria-label="Fermer"
              >
                ×
              </button>
            </div>

            <form className="modal-formulaire" onSubmit={soumettreFormule}>
              <div className="modal-grille-2">
                <label className="champ">
                  Nom de la formule *
                  <input
                    type="text"
                    autoFocus
                    placeholder="Ex. Formule Étudiant 1 €"
                    value={brouillon.nom}
                    onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })}
                  />
                </label>

                <label className="champ">
                  Tarif
                  <input
                    type="text"
                    placeholder="Ex. 1,00 €"
                    value={brouillon.prix}
                    onChange={(e) => setBrouillon({ ...brouillon, prix: e.target.value })}
                  />
                </label>
              </div>

              <div className="modal-grille-2">
                <label className="champ">
                  Catégorie
                  <select
                    value={brouillon.categorie}
                    onChange={(e) =>
                      setBrouillon({
                        ...brouillon,
                        categorie: e.target.value as CategorieFormule,
                      })
                    }
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="champ">
                  Statut
                  <select
                    value={brouillon.active ? 'active' : 'inactive'}
                    onChange={(e) =>
                      setBrouillon({ ...brouillon, active: e.target.value === 'active' })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
              </div>

              <label className="champ">
                Description
                <textarea
                  rows={2}
                  placeholder="Ex. Menu complet équilibré à tarif social pour les étudiants boursiers."
                  value={brouillon.description}
                  onChange={(e) =>
                    setBrouillon({ ...brouillon, description: e.target.value })
                  }
                />
              </label>

              <div className="champ">
                <span>Jours disponibles</span>
                <div className="jours-chips">
                  {JOURS_DISPO.map((j) => {
                    const actif = brouillon.joursDisponibles.includes(j)
                    return (
                      <button
                        key={j}
                        type="button"
                        className={`jour-puce ${actif ? 'jour-puce-actif' : ''}`}
                        onClick={() => basculerJourBrouillon(j)}
                      >
                        {j}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="modal-separateur">Composition du menu</div>

              <div className="modal-grille-2">
                <label className="champ">
                  Entrée
                  <input
                    type="text"
                    placeholder="Ex. Salade de saison"
                    value={brouillon.menu.entree}
                    onChange={(e) =>
                      setBrouillon({
                        ...brouillon,
                        menu: { ...brouillon.menu, entree: e.target.value },
                      })
                    }
                  />
                </label>

                <label className="champ">
                  Plat principal *
                  <input
                    type="text"
                    placeholder="Ex. Poulet rôti aux herbes"
                    value={brouillon.menu.platPrincipal}
                    onChange={(e) =>
                      setBrouillon({
                        ...brouillon,
                        menu: { ...brouillon.menu, platPrincipal: e.target.value },
                      })
                    }
                  />
                </label>
              </div>

              <div className="modal-grille-2">
                <label className="champ">
                  Accompagnement
                  <input
                    type="text"
                    placeholder="Ex. Riz basmati & légumes"
                    value={brouillon.menu.accompagnement}
                    onChange={(e) =>
                      setBrouillon({
                        ...brouillon,
                        menu: { ...brouillon.menu, accompagnement: e.target.value },
                      })
                    }
                  />
                </label>

                <label className="champ">
                  Dessert
                  <input
                    type="text"
                    placeholder="Ex. Yaourt ou fruit frais"
                    value={brouillon.menu.dessert}
                    onChange={(e) =>
                      setBrouillon({
                        ...brouillon,
                        menu: { ...brouillon.menu, dessert: e.target.value },
                      })
                    }
                  />
                </label>
              </div>

              <div className="champ">
                <span>Extras (facultatif)</span>
                <div className="extra-ligne">
                  <input
                    type="text"
                    placeholder="Ex. Sauce maison, pain sans gluten…"
                    value={nouvelExtra}
                    onChange={(e) => setNouvelExtra(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        ajouterExtraMenu()
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="bouton-secondaire"
                    onClick={ajouterExtraMenu}
                  >
                    Ajouter
                  </button>
                </div>
                {brouillon.menu.extras.length > 0 && (
                  <div className="liste-extras">
                    {brouillon.menu.extras.map((item, idx) => (
                      <span key={`${item}-${idx}`} className="pill pill-violet">
                        {item}
                        <button
                          type="button"
                          className="extra-retirer"
                          onClick={() => supprimerExtraMenu(idx)}
                          aria-label={`Retirer ${item}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {erreurForm && (
                <div className="bandeau-api-erreur" role="alert">
                  {erreurForm}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="bouton-secondaire"
                  onClick={onRetourCatalogue}
                >
                  Annuler
                </button>
                <button type="submit" className="bouton" disabled={enCoursEnvoi}>
                  {enCoursEnvoi
                    ? 'Enregistrement…'
                    : formuleEnEdition
                      ? 'Enregistrer'
                      : 'Créer la formule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default FormulesPage
