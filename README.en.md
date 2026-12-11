# Medislot: API

[Français](README.md) | **English**

[![CI](https://github.com/sauravbarua/medislot-api/actions/workflows/ci.yml/badge.svg)](https://github.com/sauravbarua/medislot-api/actions/workflows/ci.yml)

Medislot is a French-language platform for booking doctor appointments. This repository holds its REST API and worker. It is a portfolio project: all demo clinics and doctors are fictional.

**Stack:** TypeScript, Node.js, NestJS, PostgreSQL (pgvector), Drizzle ORM, Redis, BullMQ, Zod, Vitest, Testcontainers, Docker, GitHub Actions.

The web app is in the [medislot-web](https://github.com/sauravbarua/medislot-web) repository. Live demo: https://medislot.duckdns.org. Deployment is described in the [medislot-deploy](https://github.com/sauravbarua/medislot-deploy) repository.

## Highlights

- **No double booking:** the database forbids it, and tests fire 20 simultaneous bookings at one slot.
- **Authentication written for the project:** `httpOnly` cookies, refresh token rotation, reuse detection.
- **Tests against real services:** real PostgreSQL and Redis in containers.
- **A cautious search assistant:** it helps find a doctor, gives no medical advice and also works without AI.
- **Careful logging:** no passwords, cookies or assistant message text.

## Features

| Role    | Can                                                                |
| ------- | ------------------------------------------------------------------ |
| Visitor | Search doctors, see free slots, use the assistant                  |
| Patient | Sign up, book, cancel, manage their profile                        |
| Doctor  | Manage availability and time off, see appointments and a dashboard |
| Admin   | Manage specialties, clinics and doctors, view statistics           |

The worker sends the emails (codes, confirmation, cancellation, reminder).

## Architecture

```mermaid
flowchart LR
  client["Web app, Postman"] --> api["NestJS API"]
  api --> db[("PostgreSQL + pgvector")]
  api --> redis[("Redis")]
  redis --> worker["BullMQ worker"]
  worker --> db
  worker --> smtp["SMTP"]
  api --> cloud["Cloudinary"]
  worker --> cloud
  api --> gemini["Gemini (optional)"]
  worker --> gemini
  api --> google["Google sign-in"]
```

The API and worker share one Docker image with two different commands.

```
src/
  common/          guards, errors, filters, uploads
  config/          environment validation, logging
  database/        schema, migrations, seeds
  infrastructure/  Redis, queues, mail, storage, AI
  modules/         one module per domain
test/              integration and end-to-end
```

## Engineering decisions

### Concurrency: the database is the guard

A booking runs in a single transaction:

```mermaid
sequenceDiagram
  participant P as Patient
  participant A as API
  participant D as PostgreSQL
  participant Q as Redis
  P->>A: POST /appointments
  A->>D: Begin transaction
  A->>D: Lock the patient (FOR UPDATE)
  A->>D: Lock the doctor (FOR SHARE)
  A->>D: Checks, then insert
  D-->>A: Commit or unique violation
  A->>Q: After commit: email and reminder
  A-->>P: 201, 200 or 409
```

- Two partial unique indexes (doctor + time, patient + time) ignore cancelled appointments.
- The patient lock keeps the cap on active appointments from being raced.
- The doctor lock stops time off from slipping in between the check and the insert.
- Locks are always taken patient first, then doctor, to avoid deadlocks.
- A repeated request returns the existing appointment.
- Emails are queued after commit; a periodic task catches any that were missed.

### Slots

- Fixed 30-minute slots between 06:00 and 22:00, in `APP_TIMEZONE`.
- Weekly rules and time off; slots are computed, not stored.
- Times are saved in UTC, and daylight saving changes are tested.
- The same function lists slots and validates them.
- Changing availability never cancels an existing appointment.

### Authentication

- Short-lived JWT access token (HS256, issuer and audience checked).
- Random refresh token, stored hashed, replaced on every use.
- Reusing an old token after 10 seconds revokes the whole session.
- `httpOnly`, `SameSite=Lax` cookies, `Secure` in production.
- `Origin` header check against CSRF. `Bearer` clients are not affected.
- The account is re-read on each request, so a ban applies immediately.
- bcrypt password hashing; stricter rate limits on sensitive routes.
- Google sign-in for patients only (authorization code with `state` and PKCE).
- Admins create doctors, who set their password with a one-time code.

### One-time codes (OTP)

For email verification and password reset: 6 digits, valid for 10 minutes, 5 attempts, a 60-second resend cooldown and a daily cap. Redis stores them as an HMAC, and they are consumed atomically. Responses do not reveal whether an address exists.

### Search assistant

`POST /assistant/search` understands a request such as "un dermatologue à Paris". The model only extracts the intent, specialty and city; it never writes the answer. Replies are fixed French sentences and doctors come from the database. A keyword check points to 15, 112 or 3114. Without Gemini, a simple parser takes over.

## Tests and quality

- 214 tests in 32 files, 83.55% line coverage (measured 3 December 2026).
- Unit, integration, end-to-end and concurrency tests.
- Gemini, Cloudinary and Google sign-in are replaced in tests.
- CI runs formatting, lint, types, build, circular imports, tests with coverage and a dependency audit, then builds the image and applies the migrations.

```bash
pnpm test               # Docker must be running
pnpm test:cov           # report in coverage/index.html
pnpm test:concurrency
```

## Quick start

Requirements: Node.js 26.13.1, pnpm 12.25.1, Docker. Commands are written for Git Bash.

```bash
git clone https://github.com/sauravbarua/medislot-api.git
cd medislot-api
pnpm install
cp .env.example .env
```

Fill in `.env`:

- `POSTGRES_PASSWORD`, and the same value in `DATABASE_URL`;
- `JWT_ACCESS_SECRET` and `OTP_HMAC_SECRET`, two different values from the command below;
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`;
- `GOOGLE_*` and `CLOUDINARY_*`: placeholders are enough to start, but those features will not work;
- `DEMO_PASSWORD` (optional) to create demo data.

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Then:

```bash
pnpm docker:up
pnpm db:migrate
pnpm db:seed
pnpm dev           # terminal 1: http://localhost:4000/api/v1/health
pnpm worker:dev    # terminal 2
```

Development emails appear at `http://localhost:8025`.

### OpenAPI documentation

With `SWAGGER_ENABLED=true`, open `http://localhost:4000/api/docs`. The page suits public routes; use Postman for protected ones. `pnpm openapi:export` writes `openapi.json`.

## Docker

`compose.dev.yml` runs PostgreSQL, Redis and MailHog locally. For the API image:

```bash
pnpm docker:build   # medislot-api:local
```

Inside the image: `node dist/main.js` (API), `node dist/worker.js` (worker), `node dist/database/migrate.js` (migrations). No secret is built in.

On `main`, the CI publishes the image to `ghcr.io/sauravbarua/medislot-api` (tags `sha-<commit>` and `latest`) once the tests pass. Deployment to the VPS is described in the `medislot-deploy` repository.

## Environment variables

The API refuses to start if a variable is missing or invalid.

<!-- env:start -->

| Variable                              | Purpose                                              |
| ------------------------------------- | ---------------------------------------------------- |
| `NODE_ENV`                            | `development`, `test` or `production`                |
| `PORT`                                | API port                                             |
| `WEB_ORIGIN`                          | Allowed origin of the web app                        |
| `SWAGGER_ENABLED`                     | Enables `/api/docs` (`false` in production)          |
| `DATABASE_URL`                        | PostgreSQL connection                                |
| `APP_TIMEZONE`                        | Time zone of availability                            |
| `BOOKING_HORIZON_DAYS`                | How far ahead one can book                           |
| `MAX_ACTIVE_APPOINTMENTS_PER_PATIENT` | Cap on active appointments                           |
| `CANCELLATION_CUTOFF_HOURS`           | Minimum notice to cancel                             |
| `JWT_ACCESS_SECRET`                   | Signing secret (32 characters minimum)               |
| `ACCESS_TOKEN_TTL_MINUTES`            | Access token lifetime                                |
| `REFRESH_TOKEN_TTL_DAYS`              | Refresh token lifetime                               |
| `BCRYPT_COST`                         | Hashing cost                                         |
| `ADMIN_EMAIL`                         | Admin account created by the seed                    |
| `ADMIN_PASSWORD`                      | Admin password (12 characters minimum in production) |
| `DEMO_PASSWORD`                       | Optional: enables demo data                          |
| `REDIS_URL`                           | Redis connection                                     |
| `SMTP_HOST`                           | SMTP server                                          |
| `SMTP_PORT`                           | SMTP port                                            |
| `SMTP_SECURE`                         | TLS from the start of the connection                 |
| `SMTP_USER`                           | SMTP user (empty with MailHog)                       |
| `SMTP_PASS`                           | SMTP password                                        |
| `MAIL_FROM`                           | Email sender                                         |
| `OTP_HMAC_SECRET`                     | Secret for one-time codes                            |
| `GOOGLE_CLIENT_ID`                    | Google OAuth client                                  |
| `GOOGLE_CLIENT_SECRET`                | Google OAuth secret                                  |
| `GOOGLE_REDIRECT_URI`                 | Return page in the web app                           |
| `REMINDER_HOURS_BEFORE`               | When the reminder is sent                            |
| `CLOUDINARY_CLOUD_NAME`               | Cloudinary account                                   |
| `CLOUDINARY_API_KEY`                  | Cloudinary key                                       |
| `CLOUDINARY_API_SECRET`               | Cloudinary secret                                    |
| `GEMINI_API_KEY`                      | Gemini key (required for semantic search)            |
| `GEMINI_EMBEDDING_MODEL`              | Embedding model                                      |
| `EMBEDDING_DIMENSIONS`                | Vector size (768)                                    |
| `SEMANTIC_SEARCH_ENABLED`             | Enables semantic search                              |
| `GEMINI_EXTRACTION_MODEL`             | Assistant extraction model                           |
| `ASSISTANT_ENABLED`                   | Enables the assistant                                |
| `ASSISTANT_MAX_INPUT_CHARS`           | Maximum message length                               |
| `ASSISTANT_RATE_PER_MINUTE`           | Messages per minute per IP                           |
| `ASSISTANT_RATE_PER_DAY`              | Messages per day per IP                              |
| `ASSISTANT_GLOBAL_DAILY_CAP`          | Messages per day in total                            |
| `POSTGRES_USER`                       | Docker Compose only                                  |
| `POSTGRES_PASSWORD`                   | Docker Compose only                                  |
| `POSTGRES_DB`                         | Docker Compose only                                  |

<!-- env:end -->

## Scripts

| Script                    | Does                                          |
| ------------------------- | --------------------------------------------- |
| `dev`                     | API in development mode                       |
| `build`                   | Compiles to `dist/`                           |
| `start`                   | Starts through Nest                           |
| `start:prod`              | Compiled API in production                    |
| `worker:dev`              | Worker in development mode                    |
| `worker:start`            | Compiled worker in production                 |
| `lint`                    | ESLint                                        |
| `lint:fix`                | ESLint with fixes                             |
| `format`                  | Prettier                                      |
| `typecheck`               | Type check                                    |
| `test`                    | All tests                                     |
| `test:watch`              | Tests in watch mode                           |
| `test:cov`                | Tests with coverage                           |
| `test:e2e`                | End-to-end tests                              |
| `test:concurrency`        | Concurrency tests                             |
| `test:concurrency:repeat` | Concurrency repeated 50 times                 |
| `db:generate`             | Generates a migration                         |
| `db:migrate`              | Applies migrations                            |
| `db:seed`                 | Seed data                                     |
| `db:studio`               | Drizzle Studio (local only)                   |
| `embeddings:sync`         | Computes specialty embeddings                 |
| `eval:search`             | Evaluates search with real Gemini             |
| `openapi:export`          | Writes `openapi.json`                         |
| `audit`                   | Dependency audit (`pnpm run audit`)           |
| `docker:up`               | Starts the services                           |
| `docker:down`             | Stops the services                            |
| `docker:logs`             | Service logs                                  |
| `docker:ps`               | Service status                                |
| `docker:reset`            | **Destructive:** deletes volumes and all data |
| `docker:build`            | Builds the API image                          |
| `prepare`                 | Installs Git hooks                            |

## Postman

1. Import `postman/medislot-api.postman_collection.json`.
2. Fill in `adminPassword` and other credentials locally. Never commit them.
3. Run a `Login (...)` request: the token is saved automatically.
4. For a new patient: `Sign up`, copy the code from MailHog into `otpCode`, then `Verify email`.

## Gemini: privacy and terms

The assistant and semantic search are off by default. When on, typed text (an assistant message or a specialty search) may be sent to Google. No account or appointment data is added to it. The API does not store the messages.

According to the [Gemini API terms](https://ai.google.dev/gemini-api/terms) (read on 4 December 2026):

- on the unpaid service, Google may use content to improve its products, with possible human review;
- an application offered in the EEA, Switzerland or the UK must use the paid service;
- use for medical advice is forbidden, as are applications likely to be used by minors.

So the unpaid service is used here for local development only. In public: enable billing, or keep `ASSISTANT_ENABLED=false` and `SEMANTIC_SEARCH_ENABLED=false`.

## Known limits

- No payments, rescheduling, admin cancellation, account deletion or email change.
- After logout or a password change, an access token stays valid until it expires.
- Global rate limits are in memory: single instance, reset on restart.
- Deactivating a doctor keeps their future appointments.
- An email can be sent twice after a worker failure.
- The emergency keyword list is incomplete and not medically reviewed.
- The semantic similarity threshold has not been tuned.
- Real Gemini, Google and Cloudinary calls are not covered by tests.
- The OpenAPI document describes requests, but few or no responses.

## Troubleshooting

| Symptom                                          | Fix                                                      |
| ------------------------------------------------ | -------------------------------------------------------- |
| `Invalid environment variables`                  | Fix the listed variables in `.env`                       |
| `relation "specialty_embeddings" does not exist` | Check the migration exists, then `pnpm db:migrate`       |
| `stdin is not a tty` (Git Bash)                  | Use `node.exe` instead of `node` after a pipe            |
| `coverageFilesDirectory is required`             | `vitest` and `@vitest/coverage-v8` need the same version |
| Type errors about `google-auth-library`          | Run `pnpm install` again                                 |
| Integration tests do not start                   | Start Docker Desktop                                     |
| No email in MailHog                              | Check that `pnpm worker:dev` is running                  |
