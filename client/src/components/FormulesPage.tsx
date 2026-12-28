import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { CategorieFormule, FormuleRepas, PageActive } from '../types/crous'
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
  if (cat === 'Boursier 1 €') return 'cat-social'
  if (cat === 'Végétarien') return 'cat-vege'
  if (cat === 'Express') return 'cat-express'
  return 'cat-classique'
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
  const [idSelectionnee, setIdSelectionnee] = useState<string>(
    () => formules[0]?.id ?? '',
  )
  const [noticeUi, setNoticeUi] = useState<string | null>(null)
  const [enCoursEnvoi, setEnCoursEnvoi] = useState(false)

  const [brouillon, setBrouillon] = useState<FormuleRepas>(() =>
    creerBrouillonInitial(formuleEnEdition),
  )
  const [nouvelExtra, setNouvelExtra] = useState('')
  const [erreurForm, setErreurForm] = useState<string | null>(null)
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

  const formuleActive =
    formulesFiltrees.find((f) => f.id === idSelectionnee) ?? formulesFiltrees[0] ?? null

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
        brouillon.description.trim() ||
        'Formule CROUS avec menu dédié.',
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

    setIdSelectionnee(saved.id)
    setNoticeUi(
      formuleEnEdition
        ? `Formule « ${saved.nom} » mise à jour${isMock ? ' (aperçu UI)' : ''}.`
        : `Formule « ${saved.nom} » ajoutée${isMock ? ' à l’aperçu UI' : ' en base'}.`,
    )
  }

  if (mode === 'nouvelle-formule') {
    return (
      <div className="editeur-conteneur">
        <div className="editeur-entete">
          <button
            type="button"
            className="lien-retour"
            onClick={onRetourCatalogue}
          >
            ← Retour aux formules
          </button>

          <div className="editeur-titres">
            <h1 className="page-titre">
              {formuleEnEdition
                ? `Modifier : ${formuleEnEdition.nom}`
                : 'Nouvelle formule'}
            </h1>
            <p className="page-sous-titre">
              Définissez la formule puis composez son menu dédié.
            </p>
          </div>
        </div>

        <form className="editeur-formulaire" onSubmit={soumettreFormule}>
          <section className="carte editeur-carte">
            <h2 className="carte-titre">Informations de la formule</h2>

            <div className="grille-2col">
              <label className="champ">
                Nom de la formule *
                <input
                  type="text"
                  placeholder="Ex. Formule Étudiant 1 €"
                  value={brouillon.nom}
                  onChange={(e) =>
                    setBrouillon({ ...brouillon, nom: e.target.value })
                  }
                />
              </label>

              <label className="champ">
                Tarif
                <input
                  type="text"
                  placeholder="Ex. 1,00 €"
                  value={brouillon.prix}
                  onChange={(e) =>
                    setBrouillon({ ...brouillon, prix: e.target.value })
                  }
                />
              </label>
            </div>

            <div className="grille-2col">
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

              <div className="champ">
                <span>Statut</span>
                <div className="groupe-statut">
                  <button
                    type="button"
                    className={`chip-simple ${brouillon.active ? 'chip-simple-actif' : ''}`}
                    onClick={() => setBrouillon({ ...brouillon, active: true })}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    className={`chip-simple ${!brouillon.active ? 'chip-simple-actif' : ''}`}
                    onClick={() => setBrouillon({ ...brouillon, active: false })}
                  >
                    Brouillon
                  </button>
                </div>
              </div>
            </div>

            <label className="champ">
              Description courte
              <textarea
                rows={2}
                placeholder="Ex. Menu complet équilibré à tarif social pour le service du midi."
                value={brouillon.description}
                onChange={(e) =>
                  setBrouillon({ ...brouillon, description: e.target.value })
                }
              />
            </label>

            <div className="champ">
              <span>Jours de service</span>
              <div className="chips-simple-rangee">
                {JOURS_DISPO.map((j) => (
                  <button
                    key={j}
                    type="button"
                    className={`chip-simple ${brouillon.joursDisponibles.includes(j) ? 'chip-simple-actif' : ''}`}
                    onClick={() => basculerJourBrouillon(j)}
                  >
                    {j}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="carte editeur-carte">
            <h2 className="carte-titre">Menu propre à cette formule</h2>

            <label className="champ">
              Entrée
              <input
                type="text"
                placeholder="Ex. Velouté de potiron ou Carottes râpées"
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
                placeholder="Ex. Poulet rôti aux herbes ou Gratin végétarien"
                value={brouillon.menu.platPrincipal}
                onChange={(e) =>
                  setBrouillon({
                    ...brouillon,
                    menu: { ...brouillon.menu, platPrincipal: e.target.value },
                  })
                }
              />
            </label>

            <div className="grille-2col">
              <label className="champ">
                Accompagnement
                <input
                  type="text"
                  placeholder="Ex. Riz basmati & haricots verts"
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
                  placeholder="Ex. Yaourt brassé ou Fruit frais"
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

            <label className="champ">
              Boisson / pain inclus
              <input
                type="text"
                placeholder="Ex. Eau fraîche & petit pain"
                value={brouillon.menu.boisson}
                onChange={(e) =>
                  setBrouillon({
                    ...brouillon,
                    menu: { ...brouillon.menu, boisson: e.target.value },
                  })
                }
              />
            </label>

            <div className="champ">
              <span>Options supplémentaires (facultatif)</span>
              <div className="extra-ligne">
                <input
                  type="text"
                  placeholder="Ex. Sauce moutarde, pain sans gluten…"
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
                <ul className="liste-extras">
                  {brouillon.menu.extras.map((item, idx) => (
                    <li key={`${item}-${idx}`} className="extra-item">
                      <span>{item}</span>
                      <button
                        type="button"
                        className="bouton-suppr-mini"
                        onClick={() => supprimerExtraMenu(idx)}
                        aria-label={`Retirer ${item}`}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {erreurForm && (
            <p className="editeur-erreur" role="alert">
              {erreurForm}
            </p>
          )}

          <div className="editeur-actions">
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
                  ? 'Enregistrer les modifications'
                  : 'Ajouter la formule'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="formules-conteneur">
      <div className="formules-entete">
        <div>
          <h1 className="page-titre">Formules & Menus</h1>
          <p className="page-sous-titre">
            Sélectionnez une formule pour consulter et gérer son menu dédié.
          </p>
        </div>

        <button
          type="button"
          className="bouton"
          onClick={onAllerNouvelleFormule}
        >
          + Ajouter une formule
        </button>
      </div>

      {erreurApi && (
        <div className="notice-ui" role="alert">
          <span>Erreur serveur : {erreurApi}</span>
          {onEffacerErreur && (
            <button
              type="button"
              className="notice-fermer"
              onClick={onEffacerErreur}
              aria-label="Fermer"
            >
              ×
            </button>
          )}
        </div>
      )}

      {chargement && (
        <p className="page-sous-titre">Chargement des formules depuis le serveur…</p>
      )}

      {noticeUi && (
        <div className="notice-ui" role="status">
          <span>{noticeUi}</span>
          <button
            type="button"
            className="notice-fermer"
            onClick={() => setNoticeUi(null)}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      <div className="formules-barre-recherche">
        <input
          type="search"
          className="recherche-champ"
          placeholder="Rechercher une formule ou un plat…"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />

        <select
          className="categorie-select"
          aria-label="Filtrer par catégorie"
          value={categorieFiltre}
          onChange={(e) =>
            setCategorieFiltre(e.target.value as 'Toutes' | CategorieFormule)
          }
        >
          <option value="Toutes">Toutes les catégories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {formulesFiltrees.length === 0 ? (
        <div className="carte etat-vide-formules">
          <p>Aucune formule ne correspond à votre recherche.</p>
          <button
            type="button"
            className="bouton-secondaire"
            onClick={() => {
              setRecherche('')
              setCategorieFiltre('Toutes')
            }}
          >
            Tout afficher
          </button>
        </div>
      ) : (
        <div className="master-detail">
          <aside className="master-liste" aria-label="Liste des formules">
            {formulesFiltrees.map((f) => {
              const selectionnee = formuleActive?.id === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`carte master-item ${selectionnee ? 'master-item-actif' : ''}`}
                  onClick={() => setIdSelectionnee(f.id)}
                >
                  <div className="master-item-haut">
                    <span className={`pill-categorie ${classeCategorie(f.categorie)}`}>
                      {f.categorie}
                    </span>
                    <span className="master-prix">{f.prix}</span>
                  </div>
                  <strong className="master-nom">{f.nom}</strong>
                  <span className={`master-statut ${f.active ? 'statut-on' : 'statut-off'}`}>
                    {f.active ? '● Active' : '○ Brouillon'}
                  </span>
                </button>
              )
            })}
          </aside>

          {formuleActive && (
            <section className="carte detail-panneau" aria-label="Menu de la formule">
              <div className="detail-haut">
                <div>
                  <div className="detail-badges">
                    <span className={`pill-categorie ${classeCategorie(formuleActive.categorie)}`}>
                      {formuleActive.categorie}
                    </span>
                    <button
                      type="button"
                      className={`pill-statut ${formuleActive.active ? 'statut-actif' : 'statut-brouillon'}`}
                      onClick={() => onBasculerStatut(formuleActive.id)}
                      title="Cliquer pour basculer le statut (aperçu UI)"
                    >
                      {formuleActive.active ? '● Active' : '○ Brouillon'}
                    </button>
                  </div>
                  <h2 className="detail-titre">{formuleActive.nom}</h2>
                  <p className="detail-desc">{formuleActive.description}</p>
                </div>

                <span className="detail-prix">{formuleActive.prix}</span>
              </div>

              <div className="detail-separateur" />

              <div className="detail-menu">
                <h3 className="detail-section-titre">Menu propre à cette formule</h3>
                <dl className="menu-tableau">
                  <div className="menu-ligne">
                    <dt>Entrée</dt>
                    <dd>{formuleActive.menu.entree}</dd>
                  </div>
                  <div className="menu-ligne">
                    <dt>Plat principal</dt>
                    <dd>{formuleActive.menu.platPrincipal}</dd>
                  </div>
                  <div className="menu-ligne">
                    <dt>Accompagnement</dt>
                    <dd>{formuleActive.menu.accompagnement}</dd>
                  </div>
                  <div className="menu-ligne">
                    <dt>Dessert</dt>
                    <dd>{formuleActive.menu.dessert}</dd>
                  </div>
                  <div className="menu-ligne">
                    <dt>Boisson</dt>
                    <dd>{formuleActive.menu.boisson}</dd>
                  </div>
                  {formuleActive.menu.extras.length > 0 && (
                    <div className="menu-ligne">
                      <dt>Options</dt>
                      <dd>{formuleActive.menu.extras.join(' · ')}</dd>
                    </div>
                  )}
                </dl>
              </div>

              <div className="detail-pied">
                <div className="detail-jours">
                  <span className="detail-jours-label">Jours servis :</span>
                  {formuleActive.joursDisponibles.map((j) => (
                    <span key={j} className="jour-badge">
                      {j}
                    </span>
                  ))}
                </div>

                <div className="detail-actions">
                  <button
                    type="button"
                    className="bouton-secondaire"
                    onClick={() => onModifierFormule(formuleActive)}
                  >
                    Modifier le menu
                  </button>
                  <button
                    type="button"
                    className="bouton-secondaire"
                    onClick={() => {
                      onDupliquerFormule(formuleActive)
                      setNoticeUi(`Formule « ${formuleActive.nom} » dupliquée (aperçu UI).`)
                    }}
                  >
                    Dupliquer
                  </button>
                  <button
                    type="button"
                    className="bouton-suppr"
                    onClick={() => {
                      onSupprimerFormule(formuleActive.id)
                      setNoticeUi(`Formule « ${formuleActive.nom} » retirée de l'aperçu UI.`)
                    }}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default FormulesPage
