# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project uses [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-11-09

### Changed
- The web app is now written in **TypeScript** (strict mode, `noUnusedLocals`, `noUnusedParameters`). All `.jsx` / `.js`
  sources became `.tsx` / `.ts`; behaviour, styling and API calls are unchanged.
- `npm run build` and `npm run lint` run the TypeScript compiler first; added `npm run typecheck`.
- `scripts/check-frontend.mjs` understands TypeScript (extension-less imports, `import type`, type exports).
- Contributor docs (`CONTRIBUTING.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`) describe the TypeScript workflow.

### Added
- `frontend/src/types/api.ts`: interfaces for every API payload, mirroring the backend DTO records.
- Typed API client and services (`api.get<T>()`, per-endpoint return types), typed context values and component props.
- `useRouteId` hook for numeric route parameters and `useCurrentUser` for pages behind `RequireAuth`.
- `frontend/tsconfig.json`, `src/vite-env.d.ts` and TypeScript, `@types/react`, `@types/react-dom`, `@types/node` dev dependencies.

## [1.1.0] - 2026-11-09

### Changed
- The web app is now a **React 18 + Vite** single-page app in `frontend/`, served by nginx, which also proxies `/api`.
  The Spring Boot API moved to `backend/` and no longer serves the web app.
- Password-reset emails link to `/reset-password?token=...` (history routing) instead of `/#/reset-password`.
- `server.forward-headers-strategy=native`, so the rate limiter sees real client addresses behind nginx.
- `docker-compose.yml` runs three services (MySQL, backend, frontend); CI, CodeQL and Dependabot cover both folders.

### Removed
- The plain-JavaScript frontend and its jsdom tests; the old screenshots.

## [1.0.0] - 2026-11-08

A ground-up rebuild of the original PlayMe. See [docs/MIGRATION.md](docs/MIGRATION.md) for how to move existing data.

### Added
- JWT authentication with rotating refresh tokens, BCrypt password hashing, `USER` / `ADMIN` roles, login by email or
  mobile, password reset by email, profile and account management
- Audio streaming with HTTP range support; files stored on disk with magic-byte validation
- Responsive single-page web app: player with queue, shuffle, repeat, seek and Now Playing; search; home feed; language
  filter; likes; follows; recently played; playlists with sharing; dark and light themes; keyboard shortcuts;
  Media Session integration
- Admin console: dashboard, track/artist/album management with upload progress, user management
- Flyway migrations, OpenAPI documentation (dev profile), health probes, nightly token cleanup, demo data generator
- Backend unit and integration tests; frontend unit, smoke and lint checks; GitHub Actions CI (including MySQL schema
  validation); CodeQL; Dependabot
- Dockerfile, Docker Compose stack, `.env.example`
- `scripts/migrate_legacy.py` for moving data from the original database
- Documentation: README, architecture, API, database, deployment, testing, migration, security, contributing, code of conduct

### Changed
- Audio and images moved out of MySQL `LONGBLOB` columns into files
- Schema managed by Flyway instead of `ddl-auto=update`
- Password rules are now 8-64 characters (was 8-10)

### Removed
- Public admin sign-up, hard-coded `localhost:8080` URLs, duplicated page sets, the bundled copyrighted sample track

### Security
- Passwords are no longer stored in plain text or returned by the API
- All write endpoints require authentication; admin endpoints require the `ADMIN` role
- Strict Content-Security-Policy and related headers; per-client rate limit on credential endpoints
