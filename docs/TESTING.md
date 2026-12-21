# Testing

| Layer | Tooling | Where | What it proves |
|---|---|---|---|
| Backend unit | JUnit 5, AssertJ | `src/test/java/**/*Test.java` | Upload sniffing, storage safety, JWT handling, token utilities, validation rules, rate limiter, demo media |
| Backend integration | Spring Boot Test, MockMvc, H2 | `web/*IntegrationTest.java` | Full HTTP flows through the real security chain, services and JPA |
| Schema | GitHub Actions + MySQL 8 | `.github/workflows/ci.yml` (job `backend-mysql`) | The real Flyway migration applies and every entity matches it (`ddl-auto=validate`) |
| Frontend unit | Vitest | `frontend/src/**/*.test.ts` | Formatting, validation rules, HTTP client (bearer header, refresh-and-retry on 401, session end, offline errors, token storage) |
| Frontend types | TypeScript 5 (`strict`, `noUnusedLocals`, `noUnusedParameters`) | `npm run typecheck` (part of `npm run lint` and `npm run build`) | Every component, hook, context and API call agrees on the shape of the data |
| Frontend static checks | `frontend/scripts/check-frontend.mjs` | `npm run lint` | Imports and named exports resolve, icon names exist, every `xxxApi.method()` is defined in `services.ts` |

## Running

```bash
cd backend && ./mvnw verify    # backend (unit + integration), coverage: target/site/jacoco/index.html
cd frontend && npm ci && npm run lint && npm test && npm run build
```

Backend integration tests use an in-memory H2 database in MySQL mode with a generated schema, so they need no
services. The migration itself is exercised against MySQL in CI. To do the same locally, start a MySQL and run:

```bash
./mvnw verify \
  -Dspring.datasource.url="jdbc:mysql://127.0.0.1:3306/playme_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true" \
  -Dspring.datasource.username=root -Dspring.datasource.password=... \
  -Dspring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver \
  -Dspring.flyway.enabled=true -Dspring.jpa.hibernate.ddl-auto=validate
```

## What the integration tests cover

- **Accounts**: registration (normalisation, duplicates, validation errors), login by email and mobile, generic
  failure message, token refresh and rotation, logout, profile update, password change and its session revocation,
  password reset (single use, invalidates sessions), account deletion, bcrypt storage, no password data in responses
- **Authorisation**: anonymous → 401, user on admin endpoints → 403, disabled users lose access immediately,
  other people's playlists are invisible
- **Catalogue**: upload → list → filter → search → album/artist detail, `Range` requests answered with `206`, invalid
  or disguised uploads rejected, edit and delete (files removed), artist/album deletion rules
- **Listening features**: likes (per user, idempotent, counters), follows, play counting and recently played,
  playlists (lifecycle, duplicates, sharing)
- **Platform**: health endpoint public and other actuator endpoints blocked, security headers present

## Frontend verification beyond the unit tests

The page tests exercise real rendering and behaviour in jsdom. In addition, the UI was run in a real Chromium
against a mock API (served with the production Content-Security-Policy) and checked for:

- real audio playback, seeking, auto-advance, keyboard shortcuts, queue and Now Playing
- sign-in, protected-route redirects, playlists, add-to-playlist, settings, theme switching, session restore on reload
- **no console errors or CSP violations**
- **no horizontal overflow** on 17 pages × 5 viewport widths (360, 390, 768, 1024, 1440 px)
- phone behaviours (tab bar, mini-player, bottom-sheet menus) and tablet (icon rail)

These browser checks are scripted ad hoc rather than part of the repository's CI; adding Playwright to CI against the
real application is a sensible next step (see below).

## Regression guards

- TypeScript `strict` mode rejects possibly-`null`/`undefined` values at compile time, which is what previously showed up
  as the literal text `null` or `undefined` in the UI. API payload types live in `frontend/src/types/api.ts`.
- `npm run build` type-checks before bundling, so a type error cannot reach a Docker image.

## Verification log

### 1.2.0 (TypeScript conversion)

| Check | Result |
|---|---|
| Frontend: `npm run lint` (TypeScript `strict` + static checks) | passed, 0 type errors (55 files) |
| Frontend: `npm test` (Vitest) | 22 tests passed |
| Frontend: `npm run build` | production bundle built |
| Frontend smoke test (throwaway jsdom harness with a mocked API, not part of the repository) | home, album, artist, sign-in, auth redirect and 404 pages rendered |

The backend was not changed in this release and `./mvnw verify` was not run (see below).

### 1.1.0 (carried over, not re-run for 1.2.0)

| Check | Result |
|---|---|
| Pure-Java logic (upload sniffing, tokens, validation regexes, demo media) | passed (executed with a harness mirroring the unit tests) |
| `V1__initial_schema.sql` applied to **MySQL 8.0** | applied cleanly |
| All 72 entity columns vs the real MySQL schema (names, types, nullability, lengths) | consistent |
| `scripts/migrate_legacy.py` against a fabricated legacy database on MySQL 8.0 | correct data, bcrypt hashes verify, audio byte-identical, edge cases reported |
| Browser checks above (Chromium) | passed |
| Java sources parsed with `javac` | no syntax errors |

**Not run in the authoring environment:** `./mvnw verify` (Maven Central was not reachable from the sandbox, so the
Spring Boot application and the Java tests could not be compiled or executed there). The Java code was written to the
documented Spring Boot 3.4 / Hibernate 6 APIs and reviewed carefully, but **the first thing to do after checking the
project out is run `./mvnw verify`** (and let CI run the MySQL job). If anything fails, the error will point at a specific
line; please open an issue with the output.

## Suggested next steps

- Playwright end-to-end tests in CI against the Docker Compose stack
- Contract tests generated from the OpenAPI document
- A load test of the audio endpoint (`k6`) to size a deployment
