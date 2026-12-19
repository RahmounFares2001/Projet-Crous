import type { FormuleRepas } from '../types/crous'

export const FORMULES_INITIALES: FormuleRepas[] = [
  {
    id: 'formule-1-euro',
    nom: 'Formule Étudiant 1 €',
    categorie: 'Boursier 1 €',
    prix: '1,00 €',
    description:
      'Menu complet tarif social CROUS pour étudiants boursiers et situations précaires.',
    active: true,
    joursDisponibles: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'],
    tags: ['Tarif social', 'Équilibré', 'Option végé'],
    menu: {
      entree: 'Carottes râpées au citron ou Velouté de potiron',
      platPrincipal: 'Filet de poulet rôti aux herbes (ou Gratin de légumes)',
      accompagnement: 'Haricots verts persillés & riz basmati',
      dessert: 'Yaourt nature brassé ou Compote pomme-poire',
      boisson: 'Carafe d’eau fraîche & petit pain',
      extras: ['Sauce moutarde à l’ancienne'],
    },
  },
  {
    id: 'formule-classique',
    nom: 'Formule Brasserie Classique',
    categorie: 'Classique',
    prix: '3,30 €',
    description:
      'Formule traditionnelle servie chaque midi au restaurant universitaire du Pelvoux.',
    active: true,
    joursDisponibles: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
    tags: ['Tarif étudiant', 'Plat chaud', 'Large choix'],
    menu: {
      entree: 'Œuf mayonnaise mimosa ou Salade de tomates feta',
      platPrincipal: 'Pavé de colin sauce citronnée ou Steak haché grillé',
      accompagnement: 'Purée maison ou Pommes de terre rôties',
      dessert: 'Mousse au chocolat noir ou Fruit frais de saison',
      boisson: 'Eau minérale ou Sirop au choix',
      extras: ['Pain ciabatta', 'Fromage portion'],
    },
  },
  {
    id: 'formule-vegetarienne',
    nom: 'Formule Green & Végétarienne',
    categorie: 'Végétarien',
    prix: '3,30 €',
    description:
      'Menu 100 % végétarien riche en protéines végétales et produits de saison.',
    active: true,
    joursDisponibles: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'],
    tags: ['Végétarien', 'Circuit court', 'Sans viande'],
    menu: {
      entree: 'Houmous de pois chiches & bâtonnets de légumes',
      platPrincipal: 'Buddha bowl quinoa, falafels dorés & patate douce',
      accompagnement: 'Légumes grillés au thym & graines de courge',
      dessert: 'Salade de fruits frais menthe-citron vert',
      boisson: 'Eau infusée agrumes',
      extras: ['Vinaigrette tahini'],
    },
  },
  {
    id: 'formule-express',
    nom: 'Formule Express Campus',
    categorie: 'Express',
    prix: '2,90 €',
    description:
      'Offre rapide à emporter entre deux créneaux de cours (10h45 / 14h00).',
    active: false,
    joursDisponibles: ['Lun', 'Mar', 'Jeu', 'Ven'],
    tags: ['À emporter', 'Service rapide'],
    menu: {
      entree: 'Wrap crudités ou Mini salade coleslaw',
      platPrincipal: 'Sandwich baguette poulet rôti-crudités ou Mozza pesto',
      accompagnement: 'Sachet de pommes chips cuites au four',
      dessert: 'Cookie pépites de chocolat ou Pomme croquante',
      boisson: 'Jus de pomme bio 25 cl ou Eau plate 50 cl',
      extras: [],
    },
  },
]
