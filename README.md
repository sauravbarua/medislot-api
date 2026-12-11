# Medislot : API

**Français** | [English](README.en.md)

[![CI](https://github.com/sauravbarua/medislot-api/actions/workflows/ci.yml/badge.svg)](https://github.com/sauravbarua/medislot-api/actions/workflows/ci.yml)

Medislot est une plateforme de prise de rendez-vous médicaux en français. Ce dépôt contient son API REST et son worker. Projet de portfolio : tous les cabinets et médecins de démonstration sont fictifs.

**Technologies :** TypeScript, Node.js, NestJS, PostgreSQL (pgvector), Drizzle ORM, Redis, BullMQ, Zod, Vitest, Testcontainers, Docker, GitHub Actions.

L'application web est dans le dépôt [medislot-web](https://github.com/sauravbarua/medislot-web). Démo en ligne : https://medislot.duckdns.org. Le déploiement est décrit dans le dépôt [medislot-deploy](https://github.com/sauravbarua/medislot-deploy).

## Points forts

- **Pas de double réservation :** la base de données l'interdit, et des tests lancent 20 réservations simultanées sur le même créneau.
- **Authentification écrite pour le projet :** cookies `httpOnly`, rotation des jetons de rafraîchissement, détection de réutilisation.
- **Tests sur de vrais services :** PostgreSQL et Redis réels dans des conteneurs.
- **Assistant de recherche prudent :** il aide à trouver un médecin, ne donne aucun avis médical et fonctionne aussi sans IA.
- **Journaux prudents :** ni mots de passe, ni cookies, ni texte des messages à l'assistant.

## Fonctionnalités

| Rôle     | Possibilités                                                              |
| -------- | ------------------------------------------------------------------------- |
| Visiteur | Rechercher des médecins, voir les créneaux libres, utiliser l'assistant   |
| Patient  | Créer un compte, réserver, annuler, gérer son profil                      |
| Médecin  | Gérer ses disponibilités et absences, voir ses rendez-vous et son tableau |
| Admin    | Gérer spécialités, cabinets et médecins, consulter les statistiques       |

Les e-mails (codes, confirmation, annulation, rappel) sont envoyés par le worker.

## Architecture

```mermaid
flowchart LR
  client["Application web, Postman"] --> api["API NestJS"]
  api --> db[("PostgreSQL + pgvector")]
  api --> redis[("Redis")]
  redis --> worker["Worker BullMQ"]
  worker --> db
  worker --> smtp["SMTP"]
  api --> cloud["Cloudinary"]
  worker --> cloud
  api --> gemini["Gemini (optionnel)"]
  worker --> gemini
  api --> google["Connexion Google"]
```

L'API et le worker partagent la même image Docker, avec deux commandes différentes.

```
src/
  common/          gardes, erreurs, filtres, envois de fichiers
  config/          validation de l'environnement, journaux
  database/        schéma, migrations, données initiales
  infrastructure/  Redis, files, e-mail, stockage, IA
  modules/         un module par domaine
test/              intégration et bout en bout
```

## Choix techniques

### Concurrence : la base de données fait foi

Une réservation tient dans une seule transaction :

```mermaid
sequenceDiagram
  participant P as Patient
  participant A as API
  participant D as PostgreSQL
  participant Q as Redis
  P->>A: POST /appointments
  A->>D: Début de transaction
  A->>D: Verrou sur le patient (FOR UPDATE)
  A->>D: Verrou sur le médecin (FOR SHARE)
  A->>D: Contrôles puis insertion
  D-->>A: Validation ou conflit d'unicité
  A->>Q: Après validation : e-mail et rappel
  A-->>P: 201, 200 ou 409
```

- Deux index uniques partiels (médecin + heure, patient + heure) ignorent les rendez-vous annulés.
- Le verrou sur le patient empêche de dépasser le nombre maximal de rendez-vous actifs.
- Le verrou sur le médecin empêche qu'une absence s'intercale entre le contrôle et l'insertion.
- L'ordre des verrous est toujours patient puis médecin, pour éviter les interblocages.
- Une même demande répétée renvoie le rendez-vous existant.
- Les e-mails sont mis en file après la validation ; une tâche périodique rattrape les oublis.

### Créneaux

- Créneaux fixes de 30 minutes, entre 06:00 et 22:00, heure de `APP_TIMEZONE`.
- Des règles hebdomadaires et des absences ; les créneaux sont calculés, pas stockés.
- Les dates sont enregistrées en UTC, et les changements d'heure sont testés.
- La même fonction sert à afficher et à valider les créneaux.
- Modifier les disponibilités n'annule aucun rendez-vous existant.

### Authentification

- Jeton d'accès JWT (HS256, émetteur et audience vérifiés), de courte durée.
- Jeton de rafraîchissement aléatoire, stocké haché, remplacé à chaque usage.
- La réutilisation d'un ancien jeton après 10 secondes révoque toute la session.
- Cookies `httpOnly`, `SameSite=Lax`, `Secure` en production.
- Contrôle de l'en-tête `Origin` contre les attaques CSRF. Les clients `Bearer` ne sont pas concernés.
- Le compte est relu à chaque requête : un blocage s'applique immédiatement.
- Mots de passe hachés avec bcrypt ; limites de débit renforcées sur les routes sensibles.
- Connexion Google réservée aux patients (code d'autorisation avec `state` et PKCE).
- Les médecins sont créés par un admin et définissent leur mot de passe par code.

### Codes à usage unique (OTP)

Pour vérifier l'e-mail et réinitialiser le mot de passe : 6 chiffres, valables 10 minutes, 5 essais, 60 secondes entre deux envois et un plafond quotidien. Ils sont stockés dans Redis sous forme de HMAC et consommés de façon atomique. Les réponses ne révèlent pas si une adresse existe.

### Assistant de recherche

`POST /assistant/search` comprend une demande comme « un dermatologue à Paris ». Le modèle extrait seulement l'intention, la spécialité et la ville ; il ne rédige jamais la réponse. Les réponses sont des phrases prédéfinies et les médecins viennent de la base. Un contrôle par mots-clés renvoie vers le 15, le 112 ou le 3114. Sans Gemini, un analyseur simple prend le relais.

## Tests et qualité

- 214 tests dans 32 fichiers, 83,55 % des lignes couvertes (mesure du 3 décembre 2026).
- Tests unitaires, d'intégration, de bout en bout et de concurrence.
- Gemini, Cloudinary et la connexion Google sont remplacés dans les tests.
- La CI exécute formatage, lint, types, build, imports circulaires, tests avec couverture et audit des dépendances, puis construit l'image et applique les migrations.

```bash
pnpm test               # Docker doit être démarré
pnpm test:cov           # rapport dans coverage/index.html
pnpm test:concurrency
```

## Démarrage rapide

Prérequis : Node.js 26.13.1, pnpm 12.25.1, Docker. Les commandes sont écrites pour Git Bash.

```bash
git clone https://github.com/sauravbarua/medislot-api.git
cd medislot-api
pnpm install
cp .env.example .env
```

Remplissez `.env` :

- `POSTGRES_PASSWORD`, et la même valeur dans `DATABASE_URL` ;
- `JWT_ACCESS_SECRET` et `OTP_HMAC_SECRET`, deux valeurs différentes, générées avec la commande ci-dessous ;
- `ADMIN_EMAIL` et `ADMIN_PASSWORD` ;
- `GOOGLE_*` et `CLOUDINARY_*` : des valeurs factices suffisent pour démarrer, mais ces fonctions ne marcheront pas ;
- `DEMO_PASSWORD` (facultatif) pour créer des données de démonstration.

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Puis :

```bash
pnpm docker:up
pnpm db:migrate
pnpm db:seed
pnpm dev           # terminal 1 : http://localhost:4000/api/v1/health
pnpm worker:dev    # terminal 2
```

Les e-mails de développement sont visibles sur `http://localhost:8025`.

### Documentation OpenAPI

Avec `SWAGGER_ENABLED=true`, ouvrez `http://localhost:4000/api/docs`. Cette page convient aux routes publiques ; pour les routes protégées, utilisez Postman. `pnpm openapi:export` écrit `openapi.json`.

## Docker

`compose.dev.yml` lance PostgreSQL, Redis et MailHog en local. Pour l'image de l'API :

```bash
pnpm docker:build   # medislot-api:local
```

Dans cette image : `node dist/main.js` (API), `node dist/worker.js` (worker), `node dist/database/migrate.js` (migrations). Aucun secret n'est inclus.

Sur la branche `main`, la CI publie l'image sur `ghcr.io/sauravbarua/medislot-api` (étiquettes `sha-<commit>` et `latest`), une fois les tests passés. Le déploiement sur le VPS est décrit dans le dépôt `medislot-deploy`.

## Variables d'environnement

L'API refuse de démarrer si une variable est absente ou invalide.

<!-- env:start -->

| Variable                              | Rôle                                                     |
| ------------------------------------- | -------------------------------------------------------- |
| `NODE_ENV`                            | `development`, `test` ou `production`                    |
| `PORT`                                | Port de l'API                                            |
| `WEB_ORIGIN`                          | Origine autorisée de l'application web                   |
| `SWAGGER_ENABLED`                     | Active `/api/docs` (`false` en production)               |
| `DATABASE_URL`                        | Connexion PostgreSQL                                     |
| `APP_TIMEZONE`                        | Fuseau des disponibilités                                |
| `BOOKING_HORIZON_DAYS`                | Réservation possible jusqu'à N jours                     |
| `MAX_ACTIVE_APPOINTMENTS_PER_PATIENT` | Rendez-vous actifs maximum par patient                   |
| `CANCELLATION_CUTOFF_HOURS`           | Délai minimal pour annuler                               |
| `JWT_ACCESS_SECRET`                   | Secret de signature (32 caractères minimum)              |
| `ACCESS_TOKEN_TTL_MINUTES`            | Durée du jeton d'accès                                   |
| `REFRESH_TOKEN_TTL_DAYS`              | Durée du jeton de rafraîchissement                       |
| `BCRYPT_COST`                         | Coût du hachage                                          |
| `ADMIN_EMAIL`                         | Compte admin créé par le seed                            |
| `ADMIN_PASSWORD`                      | Mot de passe admin (12 caractères minimum en production) |
| `DEMO_PASSWORD`                       | Facultatif : active les données de démonstration         |
| `REDIS_URL`                           | Connexion Redis                                          |
| `SMTP_HOST`                           | Serveur SMTP                                             |
| `SMTP_PORT`                           | Port SMTP                                                |
| `SMTP_SECURE`                         | TLS dès la connexion                                     |
| `SMTP_USER`                           | Identifiant SMTP (vide avec MailHog)                     |
| `SMTP_PASS`                           | Mot de passe SMTP                                        |
| `MAIL_FROM`                           | Expéditeur des e-mails                                   |
| `OTP_HMAC_SECRET`                     | Secret des codes à usage unique                          |
| `GOOGLE_CLIENT_ID`                    | Client OAuth Google                                      |
| `GOOGLE_CLIENT_SECRET`                | Secret OAuth Google                                      |
| `GOOGLE_REDIRECT_URI`                 | Page de retour de l'application web                      |
| `REMINDER_HOURS_BEFORE`               | Délai du rappel avant le rendez-vous                     |
| `CLOUDINARY_CLOUD_NAME`               | Compte Cloudinary                                        |
| `CLOUDINARY_API_KEY`                  | Clé Cloudinary                                           |
| `CLOUDINARY_API_SECRET`               | Secret Cloudinary                                        |
| `GEMINI_API_KEY`                      | Clé Gemini (requise pour la recherche sémantique)        |
| `GEMINI_EMBEDDING_MODEL`              | Modèle d'embeddings                                      |
| `EMBEDDING_DIMENSIONS`                | Taille des vecteurs (768)                                |
| `SEMANTIC_SEARCH_ENABLED`             | Active la recherche sémantique                           |
| `GEMINI_EXTRACTION_MODEL`             | Modèle d'extraction de l'assistant                       |
| `ASSISTANT_ENABLED`                   | Active l'assistant                                       |
| `ASSISTANT_MAX_INPUT_CHARS`           | Longueur maximale d'un message                           |
| `ASSISTANT_RATE_PER_MINUTE`           | Messages par minute et par IP                            |
| `ASSISTANT_RATE_PER_DAY`              | Messages par jour et par IP                              |
| `ASSISTANT_GLOBAL_DAILY_CAP`          | Messages par jour au total                               |
| `POSTGRES_USER`                       | Docker Compose uniquement                                |
| `POSTGRES_PASSWORD`                   | Docker Compose uniquement                                |
| `POSTGRES_DB`                         | Docker Compose uniquement                                |

<!-- env:end -->

## Scripts

| Script                    | Action                                               |
| ------------------------- | ---------------------------------------------------- |
| `dev`                     | API en mode développement                            |
| `build`                   | Compile dans `dist/`                                 |
| `start`                   | Démarre via Nest                                     |
| `start:prod`              | API compilée en production                           |
| `worker:dev`              | Worker en mode développement                         |
| `worker:start`            | Worker compilé en production                         |
| `lint`                    | ESLint                                               |
| `lint:fix`                | ESLint avec corrections                              |
| `format`                  | Prettier                                             |
| `typecheck`               | Vérification des types                               |
| `test`                    | Tous les tests                                       |
| `test:watch`              | Tests en continu                                     |
| `test:cov`                | Tests avec couverture                                |
| `test:e2e`                | Tests de bout en bout                                |
| `test:concurrency`        | Tests de concurrence                                 |
| `test:concurrency:repeat` | Concurrence répétée 50 fois                          |
| `db:generate`             | Génère une migration                                 |
| `db:migrate`              | Applique les migrations                              |
| `db:seed`                 | Données initiales                                    |
| `db:studio`               | Drizzle Studio (local uniquement)                    |
| `embeddings:sync`         | Calcule les embeddings des spécialités               |
| `eval:search`             | Évalue la recherche avec le vrai Gemini              |
| `openapi:export`          | Écrit `openapi.json`                                 |
| `audit`                   | Audit des dépendances (`pnpm run audit`)             |
| `docker:up`               | Démarre les services                                 |
| `docker:down`             | Arrête les services                                  |
| `docker:logs`             | Journaux des services                                |
| `docker:ps`               | État des services                                    |
| `docker:reset`            | **Destructif :** supprime les volumes et les données |
| `docker:build`            | Construit l'image de l'API                           |
| `prepare`                 | Installe les hooks Git                               |

## Postman

1. Importez `postman/medislot-api.postman_collection.json`.
2. Renseignez localement `adminPassword` et les autres identifiants. Ne les validez jamais dans Git.
3. Lancez une requête `Login (...)` : le jeton est enregistré automatiquement.
4. Pour un nouveau patient : `Sign up`, copiez le code reçu dans MailHog vers `otpCode`, puis `Verify email`.

## Gemini : confidentialité et conditions

L'assistant et la recherche sémantique sont désactivés par défaut. Quand ils sont activés, le texte saisi (message à l'assistant ou recherche de spécialité) peut être envoyé à Google. Aucune donnée de compte ou de rendez-vous n'est ajoutée à l'envoi. Les messages ne sont pas enregistrés par l'API.

D'après les [conditions de l'API Gemini](https://ai.google.dev/gemini-api/terms) (consultées le 4 décembre 2026) :

- avec le service gratuit, Google peut utiliser les contenus pour améliorer ses produits, avec relecture humaine possible ;
- une application proposée dans l'EEE, en Suisse ou au Royaume-Uni doit utiliser le service payant ;
- l'usage pour un avis médical est interdit, tout comme les applications susceptibles d'être utilisées par des mineurs.

Le service gratuit est donc réservé ici au développement local. En public : activez la facturation, ou gardez `ASSISTANT_ENABLED=false` et `SEMANTIC_SEARCH_ENABLED=false`.

## Limites connues

- Pas de paiement, de report de rendez-vous, d'annulation par l'admin, de suppression de compte ni de changement d'e-mail.
- Après une déconnexion ou un changement de mot de passe, un jeton d'accès reste valable jusqu'à son expiration.
- Les limites de débit globales sont en mémoire : une seule instance, remises à zéro au redémarrage.
- Désactiver un médecin conserve ses rendez-vous futurs.
- Un e-mail peut être envoyé deux fois après une panne du worker.
- La liste des mots d'urgence est incomplète et n'a pas été validée médicalement.
- Le seuil de similarité sémantique n'a pas été calibré.
- Les appels réels à Gemini, Google et Cloudinary ne sont pas couverts par les tests.
- Le document OpenAPI décrit les requêtes, mais pas ou peu les réponses.

## Dépannage

| Symptôme                                         | Solution                                                        |
| ------------------------------------------------ | --------------------------------------------------------------- |
| `Invalid environment variables`                  | Corrigez les variables listées dans `.env`                      |
| `relation "specialty_embeddings" does not exist` | Vérifiez que la migration existe, puis `pnpm db:migrate`        |
| `stdin is not a tty` (Git Bash)                  | Utilisez `node.exe` au lieu de `node` derrière un tube          |
| `coverageFilesDirectory is required`             | `vitest` et `@vitest/coverage-v8` doivent avoir la même version |
| Erreurs de type sur `google-auth-library`        | Relancez `pnpm install`                                         |
| Les tests d'intégration ne démarrent pas         | Démarrez Docker Desktop                                         |
| Aucun e-mail dans MailHog                        | Vérifiez que `pnpm worker:dev` tourne                           |
