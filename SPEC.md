# OhRugby Product Spec

## Objectif

Construire une application de pronostics autour de matchs de rugby.

Le principe de base :

- des joueurs participent à une compétition de pronostics ;
- une compétition peut couvrir une ou plusieurs journées de championnat ;
- pour chaque journée, les joueurs saisissent leurs pronostics match par match ;
- un classement est calculé à partir des points gagnés sur chaque pronostic.

Le frontend est alimenté par l'API Express, qui persiste les données dans DynamoDB (DynamoDB Local en développement, une table par environnement sur AWS). L'application est en production depuis le début de la saison 2026-2027, avec de vrais joueurs.

## Vision Produit

L'application doit permettre de :

- consulter le calendrier des journées ;
- choisir une journée active ;
- saisir un pronostic pour chaque match de la journée ;
- visualiser les pronostics déjà saisis ;
- afficher un classement des joueurs basé sur les points ;
- faire évoluer plus tard les pronostics en ajoutant les scores exacts.

## Hypothèses Actuelles

- Le sport ciblé est le rugby.
- Les matchs sont organisés par journée.
- Un joueur pronostique chaque match d'une journée.
- Les scores exacts ne sont pas encore saisis dans la première version fonctionnelle.
- La logique de points suit les règles du TOP 14.
- La journée active correspond à la fenêtre pendant laquelle les pronostics sont autorisés.

## Règles Métier Confirmées

## 1. Format de la compétition

- Le TOP 14 réunit 14 clubs professionnels.
- Le championnat se joue en aller-retour.
- La saison régulière contient 26 journées.
- Chaque équipe joue 13 matchs à domicile et 13 matchs à l'extérieur.
- La compétition produit couvre plusieurs journées.

## 2. Journée active

- Les matchs d'une journée sont joués le week-end.
- Une journée devient active le lundi matin de la semaine de ses matchs.
- Une journée cesse d'être active le samedi à 14h (heure de Paris) de la date de ses matchs.
- Un pronostic ne peut être saisi ou modifié que pendant cette fenêtre active.
- En dehors de cette période, la journée est visible mais verrouillée pour la saisie.
- Pendant la période active, un joueur peut modifier ses pronostics autant de fois qu'il le souhaite.

## 3. Scoring réel d'un match

Le système de points réel du TOP 14 est le suivant :

- 4 points pour une victoire ;
- 2 points pour un match nul ;
- 0 point pour une défaite ;
- 1 point de bonus offensif si une équipe inscrit au moins 3 essais de plus que son adversaire ;
- 1 point de bonus défensif si une équipe perd avec 5 points d'écart ou moins.

## Questions Métier Ouvertes

- Le barème lié aux scores exacts, prévu dans une itération ultérieure, reste à définir.
- Règle d'égalité au classement : aujourd'hui deux joueurs à égalité de points reçoivent des rangs différents (départage arbitraire par l'ordre des joueurs). Rang partagé ou critère de départage à définir.

Décidé :

- **Saisie des bonus sous forme simplifiée** : un seul booléen par bonus et par match (`offensiveBonusPredicted` / `defensiveBonusPredicted` côté pronostic, `offensiveBonusAwarded` / `defensiveBonusAwarded` côté résultat), sans préciser quelle équipe l'obtient.

## Questions Techniques Ouvertes

Décisions prises pour le déploiement de l'environnement `dev` (détail et justification dans `infra/terraform/README.md`) :

- **Accès DynamoDB** : table unique sans GSI. Les matchs sont imbriqués dans l'item `Matchday` (jamais lus indépendamment) et le `matchdayId` d'un `matchId` se dérive de son préfixe (`mdX-mY`), ce qui couvre tous les accès actuels via `PK`/`SK` seuls.
- **Classement** : calculé à la demande à chaque requête, pas matérialisé — l'échelle V1 (quelques joueurs) rend cela trivial.
- **CORS ouvert (MVP)** : `ALLOWED_ORIGINS` n'est pour l'instant pas défini sur le Lambda déployé, donc toutes les origines sont autorisées (comportement déjà en place pour le développement local). À restreindre au domaine CloudFront réel avant une exposition plus large.
- **Identification des joueurs (V1)** : un code statique par joueur, vérifié par `POST /api/auth/verify` et revérifié côté serveur à chaque écriture de pronostic. Ce n'est pas une vraie authentification (voir `docs/security.md`).
- **Modules Terraform** : modules internes (`infra/terraform/modules/*`), pas de registry communautaire.

Toujours ouvert :

- Quel mécanisme d'authentification remplacera les codes statiques (joueurs et admin) après la V1 ?
- Quel domaine public et quelle stratégie de certificats SSL utiliser ? En attendant, `dev` et `prod` sont servis sur le domaine par défaut `*.cloudfront.net`.

## Fonctionnalités V1

## 1. Calendrier

- afficher la liste des journées ;
- afficher les matchs de chaque journée ;
- permettre de naviguer d'une journée à l'autre.

## 2. Pronostics

- un joueur sélectionne une journée ;
- il renseigne son pronostic pour chaque match ;
- il ne peut pronostiquer que si la journée est active ;
- dans un premier temps, le pronostic peut être limité à l'issue du match :
  - victoire équipe domicile ;
  - match nul ;
  - victoire équipe extérieure ;
- le pronostic inclut aussi les bonus offensif et défensif ;
- si un joueur ne saisit pas de pronostic sur un match, il marque `0` point pour ce match ;
- un joueur est quand même classé même s'il n'a pas pronostiqué tous les matchs.

## 3. Classement

- calculer les points d'un joueur selon les règles métier ;
- afficher un classement ordonné par total de points ;
- mettre à jour le classement au fil des résultats saisis ou importés ;
- afficher un classement par journée ;
- afficher un classement global cumulé.

## 4. Saisie des résultats

- une page `/admin` permet de saisir le résultat d'un match (issue + bonus offensif / défensif obtenus) ;
- le classement est recalculé à partir de ces résultats ;
- la saisie exige un code admin partagé (variable `ADMIN_CODE` de la Lambda, jamais versionnée) ;
- un résultat ne peut pas être saisi pour une journée à venir.

## Hors Périmètre Immédiat

- authentification réelle (la V1 se contente d'un code statique par joueur) ;
- gestion d'administration complète (au-delà de la saisie des résultats) ;
- saisie des scores exacts ;
- import automatique de résultats officiels.

## Modèle de données de démonstration

Les entités suivantes sont partagées par le frontend et l'API (`packages/shared/models/src/lib/rugby.models.ts`). Les données servant à initialiser une table (compétition, calendrier, joueurs) sont dans `apps/back-oh-rugby/src/data/`, et non dans le frontend.

- `Competition`
  - `id`
  - `name`
  - `season`
  - `matchdayIds`
  - `status` (`active` | `finished`)

- `Matchday`
  - `id` (ex. `md7`)
  - `label` (ex. `J7`)
  - `date` (date ISO `AAAA-MM-JJ` du samedi de la journée)
  - `matches`

- `Match` (imbriqué dans `Matchday`)
  - `id` (`{matchdayId}-m{n}`, ex. `md7-m3`)
  - `homeTeam`
  - `awayTeam`
  - `scheduledAt`
  - `result?` (`MatchResult`, absent tant que le résultat n'est pas saisi)

- `MatchResult`
  - `outcome` (`HOME` | `DRAW` | `AWAY`)
  - `offensiveBonusAwarded`
  - `defensiveBonusAwarded`

- `Player`
  - `id`
  - `displayName`
  - (le `code` d'accès est stocké sur le même item DynamoDB mais n'est jamais renvoyé par l'API)

- `Prediction`
  - `id`
  - `playerId`
  - `matchId`
  - `outcome` (`HOME` | `DRAW` | `AWAY`)
  - `offensiveBonusPredicted`
  - `defensiveBonusPredicted`

- `RankingEntry` (calculé à la demande, jamais stocké)
  - `playerId`
  - `displayName`
  - `points`
  - `rank`

## Barème de Scoring des Pronostics

| Pronostic                                                          | Points |
| ------------------------------------------------------------------ | ------ |
| Issue correcte (domicile / extérieur)                              | 3 pts  |
| Issue correcte (nul)                                               | 4 pts  |
| Bonus offensif : attribution correctement prévue (attribué ou non) | 1 pt   |
| Bonus défensif : attribution correctement prévue (attribué ou non) | 1 pt   |

- Chaque bonus est noté indépendamment et de façon symétrique : prédire correctement qu'un bonus **ne sera pas** attribué rapporte autant qu'un bonus correctement prévu attribué. Sans cette symétrie, prédire systématiquement un bonus ne coûterait jamais rien.
- Maximum par match : **6 pts** (nul + 2 bonus correctement prévus, attribués ou non)
- Minimum pour une issue correcte : **3 pts** (les deux bonus mal prévus)
- Un pronostic non saisi vaut **0 pt** pour ce match
- Les bonus ne rapportent des points que si l'issue est également correcte

> Score exact non pris en compte en V1 — prévu pour une itération ultérieure.

## UX Cible V1

### Direction artistique — style vintage jeu vidéo (référence : Jonah Lomu Rugby, 1997)

- typographie bold, pixelisée ou condensée — esprit arcade ;
- palette de couleurs saturées, contrastées, peu de nuances ;
- UI dense et directe : pas de blancs excessifs, tout visible d'un coup d'œil ;
- icônes simples et iconiques (maillot, ballon, score) plutôt que des illustrations ;
- animations légères style "score qui s'affiche" plutôt que transitions fluides ;
- classement affiché comme un tableau de scores d'arcade.

### Structure des écrans

- page d'accueil ou dashboard avec la compétition active ;
- liste ou tabs des journées ;
- vue détail d'une journée avec tous les matchs ;
- formulaire de pronostics simple et rapide à remplir ;
- indication claire de l'état de la journée :
  - à venir ;
  - active ;
  - verrouillée ;
- écran de classement lisible sur mobile, style leaderboard arcade.

## Architecture Technique

### Vue d'ensemble

```
[Navigateur]
     │
     ▼
[Angular – S3 + CloudFront]
     │  HTTP/REST
     ▼
[API Gateway]
     │
     ▼
[AWS Lambda – Express (handler)]
     │
     ▼
[DynamoDB]
```

### Décisions confirmées

| Sujet          | Décision                                      |
| -------------- | --------------------------------------------- |
| API            | REST, servie par Express                      |
| Exécution      | AWS Lambda derrière API Gateway HTTP API (v2) |
| Persistance    | DynamoDB, une table par environnement         |
| Infrastructure | Terraform                                     |
| Région cible   | `eu-west-3` (Paris)                           |
| Environnements | `dev` et `prod`                               |

L'API est sans état : elle ne conserve aucune session en mémoire entre deux invocations Lambda et persiste toutes les données dans DynamoDB, y compris en local (DynamoDB Local). Les règles métier, notamment le verrouillage d'une journée et le calcul des points, sont appliquées côté serveur afin de ne pas dépendre du client Angular.

### Frontend — Angular sur S3

- Application : `apps/oh-rugby` (Angular, déjà créé)
- Build : `npm exec -- nx run oh-rugby:build --configuration=production` → `dist/apps/oh-rugby/browser/`
- Déploiement : bucket S3 en mode site statique, distribué via CloudFront
- Routing SPA : rediriger les 404 vers `index.html` (règle d'erreur CloudFront ou S3)
- Variables d'environnement : l'URL de l'API est injectée au build via `environment.ts`

### Backend — Express sur AWS Lambda

- Application : `apps/back-oh-rugby` (Express, déjà créé)
- Express porte les routes, les middlewares (CORS, validation, gestion d'erreurs) et l'orchestration des cas d'usage.
- API Gateway reçoit les requêtes HTTP et les transmet en proxy à la Lambda ; la Lambda convertit l'événement API Gateway en requête Express via un adaptateur dédié.
- L'application Express doit être créée indépendamment du démarrage local (par exemple `createApp()`), afin de partager la même configuration entre le serveur de développement et le `handler` Lambda.
- Point d'entrée Lambda : `handler` exporté depuis `src/main.ts`; `app.listen` ne doit être exécuté qu'en développement local.
- L'adaptateur Express/Lambda retenu est `serverless-http`.
- Build : `npm exec -- nx run back-oh-rugby:build --configuration=production` → `dist/apps/back-oh-rugby/`
- Déploiement : fonction Lambda avec une version Node.js LTS prise en charge par AWS au moment du déploiement, exposée via API Gateway HTTP API (v2).
- CORS : si `ALLOWED_ORIGINS` est défini, il contient la liste blanche d'origines séparées par des virgules. En l'absence de cette variable, toutes les origines sont autorisées pour faciliter le développement local ; ce comportement devra être interdit en production.
- Observabilité : logs structurés dans CloudWatch, incluant un identifiant de requête et les erreurs applicatives sans exposer de données personnelles.

#### Dépendances et exécution locale

| Dépendance                 | Rôle                                                  |
| -------------------------- | ----------------------------------------------------- |
| `express`                  | Routes et middlewares de l'API                        |
| `serverless-http`          | Adaptation de l'application Express en handler Lambda |
| `@aws-sdk/client-dynamodb` | Client DynamoDB AWS SDK v3                            |
| `@aws-sdk/lib-dynamodb`    | Commandes DynamoDB de haut niveau (`DocumentClient`)  |
| `cors`                     | Gestion de la liste blanche des origines HTTP         |

Le développement local utilise le serveur Express standard ; aucun émulateur Lambda n'est requis pour démarrer l'API. Il faut en revanche une base DynamoDB Local, seedée à partir de `apps/back-oh-rugby/src/data/` :

```bash
npm install
npm run dynamodb:local              # terminal 1
npm run dynamodb:local:create-table # une seule fois
npm run seed:dynamodb:local         # une seule fois
npm run serve:back:local            # terminal 2
```

L'API est alors disponible sur `http://localhost:3333/api`; `GET /api/health` permet de vérifier son démarrage. Le client DynamoDB bascule sur la base locale via `DYNAMODB_ENDPOINT`, sans modification du code métier (détail dans `README.md` et `docs/backend.md`). Le frontend ne contient pas de mocks et interroge `http://localhost:3333/api` via `HttpClient`.

#### Contrat et responsabilités de l'API

- Les entrées HTTP sont validées avant toute écriture ; les erreurs utilisent un format JSON cohérent.
- La route d'écriture d'un pronostic vérifie côté serveur que la journée est active, que le match appartient bien à cette journée et que la valeur du pronostic est valide.
- Les futurs repositories DynamoDB ne contiendront pas de règles métier ; ils traduiront les modèles de domaine vers les items DynamoDB.
- Les calculs de classement et de score restent testables sans AWS, dans une couche métier dédiée.

#### Endpoints actuellement disponibles

| Méthode | Route                                     | Usage                                         |
| ------- | ----------------------------------------- | --------------------------------------------- |
| `GET`   | `/api/health`                             | Vérifier que l'API est disponible             |
| `GET`   | `/api/competitions/:id`                   | Lire la compétition                           |
| `GET`   | `/api/matchdays?competitionId=`           | Lister les journées et leurs matchs           |
| `GET`   | `/api/matchdays/:id`                      | Lire une journée                              |
| `GET`   | `/api/players`                            | Lister les joueurs                            |
| `POST`  | `/api/auth/verify`                        | Vérifier le code d'un joueur (connexion)      |
| `GET`   | `/api/predictions?playerId=&matchdayId=`  | Lire ses pronostics (`X-Player-Code`)         |
| `PUT`   | `/api/predictions/:matchId`               | Créer ou modifier un pronostic actif          |
| `POST`  | `/api/auth/admin`                         | Vérifier le code admin                        |
| `PUT`   | `/api/matches/:matchId/result`            | Saisir un résultat (`X-Admin-Code`)           |
| `GET`   | `/api/ranking?competitionId=&matchdayId=` | Lire le classement global ou d'une journée    |
| `GET`   | `/api/stats?competitionId=`               | Stats par joueur (précision, bonus, journées) |

### Base de données — DynamoDB

> Schéma tel qu'implémenté (`apps/back-oh-rugby/src/dynamodb/keys.ts`). Détail du raisonnement dans `docs/backend.md` et `infra/terraform/README.md`.

- Table principale : `oh-rugby-{env}` (single-table design)
- Clé de partition (`PK`) et clé de tri (`SK`) selon le pattern suivant. Chaque item porte aussi un attribut `entityType` et les dates sont enregistrées en ISO 8601 UTC.

| Entité      | PK                  | SK               |
| ----------- | ------------------- | ---------------- |
| Competition | `COMP#{id}`         | `META`           |
| Matchday    | `MATCHDAY#{id}`     | `META`           |
| Player      | `PLAYER#{id}`       | `META`           |
| Prediction  | `PLAYER#{playerId}` | `PRED#{matchId}` |

- **Aucune entité `Match` séparée** : les matchs sont imbriqués dans l'item `Matchday` (jamais lus indépendamment), et **aucun GSI** n'a été créé. Les patterns d'accès nécessaires (lire une compétition, les journées, les pronostics d'un joueur) sont tous couverts par `PK`/`SK` seuls, dès lors qu'on connaît l'id de la ressource.
- La journée d'un match se déduit de son id sans index inverse : les ids de match sont générés sous la forme `{matchdayId}-m{n}`, donc `matchdayIdFromMatchId()` retrouve le `matchdayId` en coupant la chaîne — pas besoin d'index séparé à maintenir pour ce besoin.
- Il n'y a pas d'item `RankingEntry` persistant : le classement (global ou par journée) est **calculé à la demande** à chaque requête `GET /api/ranking`, pas matérialisé — l'échelle V1 (quelques joueurs) rend ce recalcul trivial.
- Lister les joueurs (`GET /api/players`) utilise un `Scan` filtré sur `entityType = PLAYER` plutôt qu'un accès direct — assumé à l'échelle V1, à revisiter si la table grossit significativement.
- Région AWS : `eu-west-3` (Paris)
- Environnements : `dev` et `prod` (deux tables séparées)

#### Accès réels en V1

| Besoin                                             | Accès DynamoDB                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Lire une compétition                               | `GetItem` sur `PK = COMP#{id}`, `SK = META`                                                                              |
| Lire une journée et ses matchs (imbriqués)         | `GetItem` sur `PK = MATCHDAY#{id}`, `SK = META`                                                                          |
| Lire les pronostics d'un joueur (+ filtre journée) | `Query` sur `PK = PLAYER#{playerId}`, `begins_with(SK, 'PRED#')`, filtrage applicatif sur les ids de match de la journée |
| Lire un classement global ou par journée           | Calcul à la demande à partir des pronostics et des journées concernées, pas de lecture dédiée                            |

### Infrastructure

- IaC : **Terraform**
- Ressources gérées : Lambda, API Gateway, DynamoDB, S3, CloudFront, IAM roles
- Variables d'environnement Lambda : `DYNAMODB_TABLE`, `NODE_ENV`, `ALLOWED_ORIGINS`
- Logs : CloudWatch Logs (groupe `/aws/lambda/back-oh-rugby-{env}`)
- Pas de VPC (DynamoDB accessible via endpoint public)

## Calendrier des Matchs

| Journée | Date         | Matchs                                                                                                                                                        |
| ------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| J1      | 5 septembre  | Bayonne – Toulon • Bordeaux-Bègles – Racing 92 • Castres – Vannes • La Rochelle – Toulouse • Lyon – Clermont • Montpellier – Pau • Stade Français – Perpignan |
| J2      | 12 septembre | Perpignan – Castres • Vannes – Montpellier • Clermont – Stade Français • Pau – Bayonne • Racing 92 – Lyon • Toulon – La Rochelle • Toulouse – Bordeaux-Bègles |
| J3      | 19 septembre | Bayonne – Clermont • Bordeaux-Bègles – Stade Français • Vannes – Toulouse • Castres – Toulon • La Rochelle – Racing 92 • Lyon – Pau • Montpellier – Perpignan |
| J4      | 26 septembre | Perpignan – Bordeaux-Bègles • Clermont – Castres • Stade Français – Lyon • Pau – La Rochelle • Racing 92 – Bayonne • Toulon – Vannes • Toulouse – Montpellier |
| J5      | 3 octobre    | Bayonne – Stade Français • Bordeaux-Bègles – Lyon • Vannes – Pau • Castres – Toulouse • La Rochelle – Clermont • Montpellier – Toulon • Racing 92 – Perpignan |
| J6      | 10 octobre   | Perpignan – Vannes • Clermont – Bordeaux-Bègles • Lyon – La Rochelle • Stade Français – Montpellier • Pau – Castres • Toulon – Racing 92 • Toulouse – Bayonne |
| J7      | 24 octobre   | Bayonne – Lyon • Vannes – Clermont • Castres – Stade Français • La Rochelle – Bordeaux-Bègles • Racing 92 – Montpellier • Toulon – Pau • Toulouse – Perpignan |
| J8      | 31 octobre   | Perpignan – Toulon • Bordeaux-Bègles – Bayonne • Clermont – Racing 92 • Lyon – Vannes • Montpellier – Castres • Stade Français – La Rochelle • Pau – Toulouse |
| J9      | 7 novembre   | Vannes – Bordeaux-Bègles • Castres – Racing 92 • La Rochelle – Bayonne • Montpellier – Lyon • Pau – Perpignan • Toulon – Stade Français • Toulouse – Clermont |
| J10     | 28 novembre  | Bayonne – Castres • Bordeaux-Bègles – Montpellier • Clermont – Toulon • La Rochelle – Perpignan • Lyon – Toulouse • Stade Français – Vannes • Racing 92 – Pau |
| J11     | 5 décembre   | Perpignan – Clermont • Vannes – Bayonne • Castres – Lyon • Montpellier – La Rochelle • Pau – Stade Français • Toulon – Bordeaux-Bègles • Toulouse – Racing 92 |
| J12     | 19 décembre  | Bayonne – Perpignan • Bordeaux-Bègles – Pau • Clermont – Montpellier • La Rochelle – Castres • Lyon – Toulon • Stade Français – Toulouse • Racing 92 – Vannes |
| J13     | 26 décembre  | Perpignan – Lyon • Vannes – La Rochelle • Castres – Bordeaux-Bègles • Montpellier – Bayonne • Pau – Clermont • Racing 92 – Stade Français • Toulouse – Toulon |
| J14     | 2 janvier    | Bayonne – Toulouse • Bordeaux-Bègles – Perpignan • Clermont – Vannes • La Rochelle – Pau • Lyon – Racing 92 • Stade Français – Castres • Toulon – Montpellier |
| J15     | 23 janvier   | Vannes – Perpignan • Castres – Clermont • Montpellier – Stade Français • Pau – Lyon • Racing 92 – Bordeaux-Bègles • Toulon – Bayonne • Toulouse – La Rochelle |
| J16     | 30 janvier   | Perpignan – Stade Français • Bordeaux-Bègles – Vannes • Clermont – Toulouse • La Rochelle – Toulon • Lyon – Bayonne • Pau – Montpellier • Racing 92 – Castres |
| J17     | 20 février   | Bayonne – La Rochelle • Perpignan – Pau • Vannes – Castres • Montpellier – Racing 92 • Stade Français – Bordeaux-Bègles • Toulon – Clermont • Toulouse – Lyon |
| J18     | 27 février   | Bordeaux-Bègles – Toulon • Castres – Perpignan • Clermont – Bayonne • La Rochelle – Stade Français • Lyon – Montpellier • Pau – Vannes • Racing 92 – Toulouse |
| J19     | 20 mars      | Bayonne – Bordeaux-Bègles • Perpignan – Racing 92 • Castres – La Rochelle • Montpellier – Clermont • Stade Français – Pau • Toulon – Lyon • Toulouse – Vannes |
| J20     | 27 mars      | Bayonne – Montpellier • Perpignan – La Rochelle • Bordeaux-Bègles – Toulouse • Vannes – Stade Français • Clermont – Pau • Lyon – Castres • Racing 92 – Toulon |
| J21     | 17 avril     | Castres – Bayonne • La Rochelle – Vannes • Lyon – Perpignan • Montpellier – Bordeaux-Bègles • Stade Français – Clermont • Pau – Racing 92 • Toulon – Toulouse |
| J22     | 24 avril     | Bayonne – Pau • Perpignan – Montpellier • Bordeaux-Bègles – La Rochelle • Vannes – Toulon • Clermont – Lyon • Stade Français – Racing 92 • Toulouse – Castres |
| J23     | 8 mai        | Bayonne – Vannes • Clermont – Perpignan • Lyon – Stade Français • Montpellier – Toulouse • Pau – Bordeaux-Bègles • Racing 92 – La Rochelle • Toulon – Castres |
| J24     | 15 mai       | Perpignan – Bayonne • Bordeaux-Bègles – Clermont • Vannes – Racing 92 • Castres – Montpellier • La Rochelle – Lyon • Stade Français – Toulon • Toulouse – Pau |
| J25     | 29 mai       | Bayonne – Racing 92 • Castres – Pau • Clermont – La Rochelle • Lyon – Bordeaux-Bègles • Montpellier – Vannes • Toulon – Perpignan • Toulouse – Stade Français |
| J26     | 5 juin       | Perpignan – Toulouse • Bordeaux-Bègles – Castres • Vannes – Lyon • La Rochelle – Montpellier • Stade Français – Bayonne • Pau – Toulon • Racing 92 – Clermont |

## Prochaines étapes

- ajouter les scores exacts dans une itération suivante (barème à définir) ;
- protéger la saisie des résultats ;
- remplacer les codes statiques par une vraie authentification avant toute ouverture au-delà du groupe actuel.
