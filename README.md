# OhRugby

<a alt="Nx logo" href="https://nx.dev" target="_blank" rel="noreferrer"><img src="https://raw.githubusercontent.com/nrwl/nx/master/images/nx-logo.png" width="45"></a>

Application de pronostics de rugby, construite avec Angular et une API Express destinée à AWS Lambda.

## Démarrage local

Installer les dépendances une seule fois :

```bash
npm install
```

En local, le backend lit et écrit dans DynamoDB (voir `infra/terraform/README.md` pour le déploiement en vrai) — il faut donc une base à côté de lui. Deux options :

### Option A — DynamoDB Local (recommandé, tout tourne en local)

Nécessite Java 17+ et le cask Homebrew `dynamodb-local` (`brew install --cask dynamodb-local`, une seule fois). Détail complet, y compris le pourquoi de chaque variable d'environnement, dans `docs/backend.md` ("DynamoDB Local").

**Terminal 1** — DynamoDB Local, à garder ouvert :

```bash
npm run dynamodb:local
```

**Une seule fois** (recrée la table vide — échoue si elle existe déjà, ce qui est le signal qu'elle y est déjà) :

```bash
npm run dynamodb:local:create-table
npm run seed:dynamodb:local
```

**Terminal 2** — l'API, branchée sur cette base locale :

```bash
npm run serve:back:local
```

### Option B — pointer sur l'environnement `dev` déployé

Pas de backend local à lancer : dans `apps/oh-rugby/src/environments/environment.ts`, remplacer temporairement `apiUrl` par l'URL de l'API `dev` (`aws apigatewayv2 get-apis --region eu-west-3` pour la retrouver). Pratique pour tester vite le frontend contre de vraies données, mais ne pas committer ce changement — c'est la valeur par défaut de toute l'équipe.

### Dans tous les cas

L'API répond sur `http://localhost:3333/api` ; vérifier son état avec :

```bash
curl http://localhost:3333/api/health
```

La réponse contient la version de l'API (`{"status":"ok","version":"x.y.z"}`). Le frontend affiche la sienne dans le header, à côté du logo. Les deux viennent du champ `version` du `package.json` racine (règles de montée de version : `AGENTS.md`, section Versioning).

Démarrer le frontend Angular dans un dernier terminal :

```bash
npm exec -- nx run oh-rugby:serve
```

Arrêter n'importe lequel de ces process avec `Ctrl+C` dans son terminal.

## Déploiement AWS

L'infrastructure (DynamoDB, Lambda, API Gateway, S3, CloudFront) est gérée par Terraform, déployée automatiquement par GitHub Actions : push sur `develop` → environnement `dev`, push sur `main` → environnement `prod`. Voir `infra/terraform/README.md` pour la procédure de bootstrap (à faire une fois, manuellement).

### Routes de l'API

| Méthode | Route                                             |
| ------- | ------------------------------------------------- |
| `GET`   | `/api/health`                                     |
| `GET`   | `/api/competitions/comp1`                         |
| `GET`   | `/api/matchdays?competitionId=comp1`              |
| `GET`   | `/api/matchdays/md5`                              |
| `GET`   | `/api/players`                                    |
| `POST`  | `/api/auth/verify`                                |
| `POST`  | `/api/auth/admin`                                 |
| `GET`   | `/api/predictions?playerId=p1&matchdayId=md5`     |
| `PUT`   | `/api/predictions/:matchId`                       |
| `PUT`   | `/api/matches/:matchId/result`                    |
| `GET`   | `/api/ranking?competitionId=comp1`                |
| `GET`   | `/api/ranking?competitionId=comp1&matchdayId=md5` |
| `GET`   | `/api/stats?competitionId=comp1`                  |

Détail de chaque route dans `SPEC.md` ("Endpoints actuellement disponibles").

### Code de la page `/admin`

La page `/admin` (saisie des résultats) demande un code admin partagé, lu par l'API dans la variable d'environnement `ADMIN_CODE`.

| Environnement | D'où vient le code                                                                   |
| ------------- | ------------------------------------------------------------------------------------ |
| local         | `admin` par défaut (`npm run serve:back:local`, surchargeable avec `ADMIN_CODE=xxx`) |
| `dev`, `prod` | secret GitHub `ADMIN_CODE` de l'environnement, jamais versionné                      |

Définir ou changer le code de `dev` / `prod` :

1. GitHub → Settings → Environments → `dev` (puis `prod`) → **Environment secrets** → Add secret : nom `ADMIN_CODE`, valeur = le code choisi.
2. Relancer le déploiement de l'environnement : la Lambda ne prend la nouvelle valeur qu'au déploiement suivant.

À savoir :

- **Secret, pas Variable** : le workflow lit `secrets.ADMIN_CODE`. Rangé dans "Environment variables", il n'est pas lu.
- Un secret GitHub ne se relit pas : en cas d'oubli, en redéfinir un.
- Sans ce secret, la page refuse tous les codes (l'API est "fail closed").
- Un code court ou facile à deviner (ex. `admin`) laisse n'importe qui modifier les résultats, donc le classement.

Détails : `infra/terraform/README.md` (configuration GitHub) et `docs/backend.md` (contrôle côté API).

Construire les applications de production :

```bash
npm exec -- nx run oh-rugby:build --configuration=production
npm exec -- nx run back-oh-rugby:build --configuration=production
```

## Vue d’ensemble

- `oh-rugby` : frontend Angular.
- `back-oh-rugby` : API Express, exécutée localement avec Node puis déployée dans AWS Lambda.
- `models` : modèles TypeScript partagés.

Documentation détaillée par thème — ce qui a été fait, pourquoi, et les concepts sous-jacents expliqués pour qui découvre le projet ou la stack :

- [`docs/frontend.md`](docs/frontend.md) — Angular : routing, fake auth, environnements, direction artistique, tests.
- [`docs/backend.md`](docs/backend.md) — Express/Lambda : adaptateur serverless-http, DynamoDB single-table, scoring, verrouillage serveur.
- [`docs/infra.md`](docs/infra.md) — Terraform/CI-CD : bootstrap, isolation des environnements, sécurité IAM, pipeline de déploiement.
- [`docs/security.md`](docs/security.md) — état des lieux sécurité transversal : ce qui protège déjà l'app, les failles connues classées par priorité, pourquoi c'est un compromis assumé.

`SPEC.md` reste la spec produit/métier (règles, modèle de données), `infra/terraform/README.md` le runbook opérationnel (bootstrap, déploiement, dépannage).

Commandes Nx utiles :

```bash
# Construire les deux applications
npm exec -- nx run-many -t build --projects=oh-rugby,back-oh-rugby

# Voir le graphe des dépendances
npm exec -- nx graph
```

## Structure du dépôt

```
├── apps/
│   ├── oh-rugby/         - frontend Angular (S3 + CloudFront)
│   └── back-oh-rugby/    - API Express (AWS Lambda + API Gateway)
├── packages/
│   └── shared/models/    - modèles et règles métier partagés front/back
├── infra/terraform/      - infrastructure AWS (dev / prod)
├── docs/                 - documentation par thème
├── SPEC.md               - spec produit / métier
└── TODO.md               - avancement et dette connue
```
