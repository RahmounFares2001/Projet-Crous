# Client — KPI Cafétéria CROUS (UFR ST)

Interface web qui affiche, pour la cafétéria CROUS de l'UFR ST (Campus du Pelvoux),
le nombre de repas à préparer chaque jour, la prévision de la semaine, l'historique
« estimé vs servi », et un formulaire pour saisir les repas réellement servis.

Technologies : **React 19 + Vite + TypeScript**, CSS simple (aucune librairie UI ni de graphiques).

## Lancer le projet

```powershell
cd client
npm install
npm run dev
```

Puis ouvrir <http://localhost:5173>. Par défaut, l'application utilise des **données d'exemple**
(aucun serveur nécessaire) ; un badge « Données d'exemple » est alors affiché en haut à droite.

Autres commandes :

| Commande          | Rôle                                                      |
| ----------------- | --------------------------------------------------------- |
| `npm run build`   | Vérifie les types (TypeScript) et construit dans `dist/`  |
| `npm run preview` | Sert le dossier `dist/` pour tester la version construite |
| `npm run lint`    | Analyse le code avec oxlint                               |

## Structure des dossiers

```
client/
├── .env.example          # modèle de configuration (VITE_USE_MOCK)
├── index.html            # page HTML (charge la police Inter)
├── vite.config.ts        # config Vite + proxy /api → http://localhost:3000
└── src/
    ├── main.tsx          # point d'entrée React
    ├── App.tsx / .css    # assemblage de l'écran d'accueil + mise en page responsive
    ├── index.css         # styles globaux : couleurs, cartes, boutons, badges
    ├── types/kpi.ts      # types du contrat d'API (KpiDuJour, PrevisionJour, RepasServi)
    ├── api/
    │   ├── index.ts      # choisit mock ou http selon VITE_USE_MOCK
    │   ├── mock.ts       # fausse API avec données d'exemple en mémoire
    │   └── http.ts       # vraie API (fetch vers le serveur NestJS)
    ├── hooks/
    │   └── useDonnees.ts # charge toutes les données et permet de les recharger
    ├── utils/
    │   ├── dates.ts      # formats de dates en français, jours de service
    │   └── estimation.ts # moyenne des 4 derniers mêmes jours, écart, tolérance
    └── components/       # un fichier .tsx + un .css par composant
        ├── CarteDuJour       # grande carte verte (chargement / pas de données / normal)
        ├── CarteKpi          # petite carte réutilisable
        ├── PrevisionSemaine  # barres verticales en CSS
        ├── FormulaireRepas   # saisie avec validation
        └── TableauHistorique # estimé vs servi + statut
```

Les composants n'importent **jamais** `mock.ts` ou `http.ts` directement : ils passent
toujours par `src/api/index.ts`.

## Passer des données d'exemple aux vraies données

1. Copier `.env.example` en `.env` (dans `client/`).
2. Changer **une seule ligne** :
   ```
   VITE_USE_MOCK=false
   ```
3. Lancer le serveur NestJS sur le port 3000, puis relancer `npm run dev`
   (Vite ne lit le fichier `.env` qu'au démarrage).

En développement, Vite redirige toutes les requêtes `/api/...` vers `http://localhost:3000`
(proxy configuré dans `vite.config.ts`) : pas de problème de CORS.

Pour tester l'écran « Pas encore assez de données », mettre `SIMULER_AUCUNE_DONNEE = true`
dans `src/api/mock.ts`.

## Contrat d'API

Toutes les dates sont des chaînes `AAAA-MM-JJ`. Les noms des champs doivent être
**exactement** ceux de `src/types/kpi.ts`.

### `GET /api/kpi/today` → `KpiDuJour`

```json
{
  "date": "2026-12-09",
  "jour": "mercredi",
  "repasEstimes": 268,
  "toleranceRepas": 50,
  "effectifPresent": null,
  "methode": "moyenne des 4 derniers mercredis"
}
```

- `repasEstimes` : `null` s'il n'y a pas encore assez d'historique (affiche l'état vide).
- `effectifPresent` : `null` tant que les emplois du temps (Hyperplanning) ne sont pas branchés.
- `methode` : texte affiché après « Méthode : ».

### `GET /api/forecast?days=7` → `PrevisionJour[]`

```json
[
  { "date": "2026-12-09", "jour": "mercredi", "repasEstimes": 268 },
  { "date": "2026-12-12", "jour": "samedi", "repasEstimes": null }
]
```

Les 7 prochains jours à partir d'aujourd'hui (inclus). Le client retire lui-même le samedi
et le dimanche.

### `GET /api/meals?from=AAAA-MM-JJ&to=AAAA-MM-JJ` → `RepasServi[]`

`from` et `to` sont facultatifs (bornes incluses). Le client demande les 70 derniers jours.

```json
[
  { "date": "2026-12-08", "servis": 273, "pertes": 12, "rupture": false },
  { "date": "2026-12-07", "servis": 302 }
]
```

### `POST /api/meals` (corps JSON `RepasServi`) → `RepasServi`

```json
{ "date": "2026-12-08", "servis": 273, "pertes": 12, "rupture": false }
```

- `pertes` et `rupture` sont facultatifs.
- Si un repas existe déjà pour cette date, le mock le remplace (comportement conseillé pour le serveur).
- En cas d'erreur, répondre avec un code HTTP ≥ 400 et `{ "message": "..." }` :
  le message est affiché dans le formulaire.

## Calculs faits côté client

L'« estimé » des jours passés (tableau, carte « Repas servis hier », « Jours dans la tolérance »)
est recalculé dans le navigateur par `src/utils/estimation.ts`, avec la même méthode que
la carte du jour : **moyenne des 4 derniers mêmes jours de la semaine**. Un jour est
« dans la tolérance » si `|servi − estimé| ≤ toleranceRepas`.
