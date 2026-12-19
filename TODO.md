# TODO — OhRugby

## Decisions a prendre avant de coder

- [x] Definir le bareme de points — victoire correcte : 3 pts, nul correct : 4 pts, +1 pt par bonus (offensif / defensif) correctement prevu, attribue ou non (max 6 pts/match, bonus valides seulement si issue correcte) — voir `SPEC.md`
- [x] Direction artistique : style vintage jeu video arcade (ref. Jonah Lomu Rugby 1997) — typo bold/condensee, couleurs saturees, UI dense, leaderboard style arcade
- [x] Stack backend : API REST Express sur AWS Lambda, exposee par API Gateway HTTP API, avec DynamoDB comme base de donnees
- [x] Infrastructure : Terraform ; region AWS cible : `eu-west-3` (Paris) ; environnements : `dev` et `prod`
- [x] Adaptateur Express/Lambda retenu : `serverless-http`
- [x] Valider les patterns d'acces DynamoDB et decider si un troisieme GSI est necessaire pour `playerId + matchdayId` — decision : pas de GSI, les matchs sont imbriques dans l'item `Matchday` et le matchday d'un `matchId` se derive de son prefixe (`mdX-mY`), donc tous les acces actuels passent par `PK`/`SK` (voir `infra/terraform/README.md`)
- [x] Decider si les classements sont calcules a la demande ou materialises — decision : a la demande (echelle V1 trop petite pour justifier une materialisation)
- [ ] Definir la strategie d'authentification post-V1 et le lien entre l'identite authentifiee et un `Player`
- [x] Choisir l'outil IaC Terraform : modules custom ou registry communautaire (terraform-aws-modules) ? — decision : modules internes (`infra/terraform/modules/*`)
- [ ] Definir le nom de domaine et la strategie SSL (ACM + CloudFront) — differe : le front `dev`/`prod` est servi sur le domaine `*.cloudfront.net` par defaut en attendant l'achat d'un nom de domaine
- [ ] Definir les origines CORS autorisees pour `dev`, `prod` et le developpement local — pour l'instant `ALLOWED_ORIGINS` n'est pas defini sur le Lambda (MVP, toutes origines autorisees) ; a restreindre au domaine CloudFront reel avant une exposition plus large
- [x] Configurer l'URL de l'API Angular par environnement — `environment.ts`/`environment.dev.ts`/`environment.prod.ts` + `fileReplacements`, injectee par le pipeline de deploiement

---

## Phase 1 — MVP front (`apps/oh-rugby`)

> Objectif : application Angular fonctionnelle, alimentee par l'API locale.

### Modeles partages (`packages/shared/models`)

- [x] Creer le type `Competition`
- [x] Creer le type `Matchday`
- [x] Creer le type `Match` (+ `MatchResult`)
- [x] Creer le type `Player`
- [x] Creer le type `Prediction`
- [x] Creer le type `RankingEntry`
- [x] Creer l'enum `MatchOutcome` (`HOME` | `DRAW` | `AWAY`)
- [x] Creer l'enum `MatchdayStatus` (`UPCOMING` | `ACTIVE` | `LOCKED`)
- [x] Exporter tous les types depuis l'index public de la lib

### Donnees mockees

- [x] Definir les 14 equipes TOP 14 dans les donnees de demonstration de l'API
- [x] Definir les 26 journees avec leurs 7 matchs chacune dans les donnees de demonstration de l'API
- [x] Definir les joueurs de demonstration dans l'API
- [x] Definir des pronostics existants dans l'API
- [x] Deplacer les donnees de demonstration du frontend vers `apps/back-oh-rugby/src/data/`

### Services

- [x] ~~`CompetitionService`~~ — fusionne dans `MatchdayService` (signal `competition`)
- [x] `MatchdayService` — lister les journees, recuperer une journee, calculer son statut, saisir un resultat
- [x] ~~`MatchService`~~ — inutile : les matchs sont imbriques dans `Matchday`
- [x] `PredictionService` — lire / ecrire les pronostics d'un joueur via l'API
- [x] `RankingService` — recuperer le classement (par journee et global) calcule par l'API
- [x] ~~`ScoringService`~~ — remplace par `scorePrediction` de `@org/models`, partage avec le back (le classement officiel reste calcule cote back)
- [x] `PlayerService` — liste des joueurs, connexion par code, session en `localStorage`

### Pages et composants

- [x] Page dashboard : competition active + journee courante + liste des journees avec leur statut (upcoming / active / locked)
- [x] Page journee : liste des matchs + formulaire de pronostics
  - [x] Carte match (avec blasons generes)
  - [x] Saisie pronostic (issue + bonus)
  - [x] Indicateur visuel du statut de la journee
  - [x] Verrouillage du formulaire si journee non active
- [x] Page classement
  - [x] Onglet classement global cumule
  - [x] Onglet classement par journee
- [x] Page login (code par joueur)
- [x] Page `/admin` : saisie des resultats

---

## Phase 2 — Backend Express sur Lambda (`apps/back-oh-rugby`)

### Setup Lambda

- [x] Installer les dependances runtime : `serverless-http`, AWS SDK DynamoDB et CORS
- [x] Configurer `serverless-http`
- [x] Separer la creation de l'application Express du demarrage local (`createApp` / `app.listen`)
- [x] Adapter `src/main.ts` pour exporter un `handler` Lambda (garder `app.listen` uniquement pour le dev local)
- [x] Ajouter les middlewares JSON, CORS et gestion d'erreurs
- [x] Ajouter un endpoint de sante (`GET /api/health`)

### Routes API

- [x] Formaliser le contrat des reponses et erreurs HTTP
- [x] `GET /api/competitions/:id`
- [x] `GET /api/matchdays?competitionId=`
- [x] `GET /api/matchdays/:id`
- [x] `GET /api/players`
- [x] `GET /api/predictions?playerId=&matchdayId=`
- [x] `PUT /api/predictions/:matchId` (valide l'entree et verifie cote serveur que la journee est active)
- [x] `GET /api/ranking?competitionId=`
- [x] `GET /api/ranking?competitionId=&matchdayId=`

### Couche DynamoDB

- [x] Installer le client AWS SDK v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`)
- [x] Creer un module `dynamo.client.ts` (singleton) — `src/dynamodb/client.ts`
- [x] Definir les types d'items DynamoDB et les fonctions de mapping domaine ↔ DynamoDB — `src/dynamodb/keys.ts` + mapping inline par repository
- [x] Creer les repositories : `Competition`, `Matchday`, `Player`, `Prediction` — pas de repository `Match` ni `Ranking` distincts (matchs imbriques dans `Matchday`, classement calcule a la demande, voir plus haut)
- [x] Implementer les requetes via `PK/SK` — pas de GSI (decision documentee dans `infra/terraform/README.md`)
- [x] Implementer le pattern retenu pour les pronostics d'un joueur par journee
- [x] Implementer la logique de scoring cote back, independamment des repositories — `src/domain/scoring.ts`
- [x] Ajouter des tests unitaires des regles metier — `src/domain/scoring.spec.ts` ; tests d'integration des routes non faits

### Seed

- [x] Script de seed DynamoDB : journees, matchs, equipes, joueurs, pronostics — `npm run seed:dynamodb` (`src/scripts/seed.ts`), et workflow manuel `seed-dynamodb.yml`
- [x] Deplacer les donnees de demonstration du frontend vers l'API en memoire

---

## Phase 3 — Infrastructure Terraform (`infra/terraform/`)

- [x] Configurer le backend Terraform (S3 remote state + DynamoDB lock) — `bootstrap/` (a appliquer une fois manuellement, voir `infra/terraform/README.md`)
- [x] Creer les workspaces `dev` et `prod` — via fichiers `envs/dev.tfvars`+`dev.backend.hcl` / `envs/prod.tfvars`+`prod.backend.hcl` plutot que des workspaces Terraform natifs (etats totalement isoles, plus simple a auditer par environnement)
- [x] Module DynamoDB : table `oh-rugby-{env}` — sans GSI (decision documentee dans `infra/terraform/README.md`)
- [x] Module Lambda : runtime `nodejs22.x` + IAM role + politique DynamoDB scopee a la table de l'environnement
- [x] Module API Gateway : HTTP API v2 connectee a la Lambda — CORS gere cote Express (`ALLOWED_ORIGINS`), pas au niveau API Gateway
- [x] Module S3 : bucket site statique
- [x] Module CloudFront : distribution + regle 403/404 vers index.html — pas de certificat ACM (domaine par defaut `*.cloudfront.net`, voir question technique "domaine" toujours ouverte)
- [x] Module CloudWatch : log group Lambda + log group API Gateway
- [x] Definir les variables (`env`, `region`, `account_id`) et les outputs (URL API, domaine CloudFront, nom du bucket, etc.) — pas de `domain_name` (hors perimetre pour l'instant)

---

## Phase 4 — Branchement Front sur l'API

- [x] Remplacer les mocks par de vrais appels HTTP
- [ ] Gerer les etats de chargement et les erreurs dans l'UI
- [x] Tester le flux complet en local (Express + DynamoDB Local + Angular dev)
- [x] Tester le flux complet sur `dev` AWS

---

## Phase 5 — Deploiement

- [x] Documenter la procedure de deploiement manuel — `infra/terraform/README.md` ; le deploiement applicatif est desormais automatise via GitHub Actions (`deploy-dev.yml` sur push `develop`, `deploy-prod.yml` sur push `main`), seul le bootstrap initial reste manuel
- [x] Deployer l'infra Terraform sur `dev`
- [x] Deployer l'application sur `dev` (front + back)
- [x] Valider le flux complet sur `dev`
- [x] Deployer sur `prod` — en service avec de vrais joueurs depuis le debut de la saison 2026-2027

---

## Dette et corrections identifiees

- [x] Deadline de saisie calculee explicitement en `Europe/Paris` (samedi 14h heure de Paris), identique cote API et cote front — `packages/shared/models/src/lib/matchday-status.ts`
- [x] Factoriser le calcul du statut de journee dans `packages/shared/models`
- [x] Factoriser aussi le scoring dans `packages/shared/models` (`scorePrediction`)
- [x] Proteger `PUT /api/matches/:matchId/result` et la page `/admin` (code admin `ADMIN_CODE`), et refuser un resultat sur une journee `UPCOMING`
- [x] `GET /api/predictions` : exiger le code du joueur (plus de lecture des pronostics des autres avant la deadline)
- [ ] Creer le secret GitHub `ADMIN_CODE` dans les environnements `dev` et `prod` (Environment secrets, pas Variables ; sinon la saisie des resultats est refusee), puis redeployer
- [ ] Sortir les codes joueurs du depot (`players.seed.ts`)
- [ ] Gerer les egalites au classement (rang partage ou critere de departage)
- [ ] Seed : ne plus ecraser les resultats deja saisis dans les journees, et rejouer les `UnprocessedItems` de `BatchWriteItem`
- [x] Supprimer les residus du template Nx (`packages/shop/*`, `packages/api/products`, `product.model.ts`, `nx-welcome.ts`, dependances `axios` / React inutilisees)
- [ ] Tests d'integration des autres routes Express (controles d'acces deja couverts par `app.spec.ts`)
