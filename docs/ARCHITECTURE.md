# Architecture

## Overview

PlayMe has three parts: a **React single-page app** (`frontend/`), a **Spring Boot JSON API** under `/api/v1`
(`backend/`) and **MySQL**. In production nginx serves the built React app and proxies `/api` to Spring Boot, so the
browser sees one origin (no CORS). In development Vite does the same proxying. Metadata lives in MySQL; audio and
images live on disk (or any storage you plug in).

```mermaid
flowchart LR
  subgraph Browser
    UI["React app<br/>(Vite build, React Router)"]
    AUDIO["&lt;audio&gt; element"]
  end
  subgraph "Spring Boot"
    SEC["Security filters<br/>CSP · rate limit · JWT"]
    API["Controllers /api/v1"]
    SVC["Services"]
    STORE["StorageService"]
  end
  DB[("MySQL<br/>Flyway-managed schema")]
  FS[("Media files<br/>audio/ images/")]
  UI -- "JSON + Bearer token" --> SEC --> API --> SVC --> DB
  AUDIO -- "GET /tracks/{id}/audio (Range)" --> API --> STORE --> FS
  SVC --> STORE
```

## Backend layers

| Layer | Responsibility | Rules |
|---|---|---|
| `web` | HTTP only: parse, validate (`@Valid`), delegate, shape the response | No business logic, no repositories (except streaming media) |
| `service` | Business rules and transactions | Owns `@Transactional`; maps entities to DTOs *inside* the transaction (`open-in-view` is off) |
| `repository` | Spring Data JPA queries | Search queries take `''` instead of `NULL` for "no filter" |
| `domain` | JPA entities | No Lombok; the schema is owned by Flyway, not Hibernate |
| `dto` | Request/response records and shared validation rules | Passwords and hashes never appear in a response type |
| `security` | JWT creation/validation, filters | Stateless: no HTTP session |
| `storage` | Save/load/delete media | Validates by magic bytes, generates its own file names, blocks path traversal |

Errors are converted in one place (`GlobalExceptionHandler`) into RFC 7807 problem responses:
`{"status": 400, "title": "...", "detail": "...", "code": "validation_failed", "errors": {"email": "..."}}`.
The `code` is stable and meant for programs; `detail` is written for people.

## Authentication

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  B->>A: POST /auth/login {identifier, password}
  A-->>B: accessToken (JWT, 1 h) + refreshToken (opaque, 30 d)
  B->>A: GET /me  Authorization: Bearer accessToken
  Note over B,A: 1 hour later the access token expires
  B->>A: GET /me  (expired token)
  A-->>B: 401
  B->>A: POST /auth/refresh {refreshToken}
  A-->>B: new accessToken + new refreshToken (old one is revoked)
  B->>A: GET /me  (retried automatically)
```

- **Access token**: a signed JWT (HS256) holding the user id, email and role. Short-lived, kept in memory only.
- **Refresh token**: 256 random bits. Only its SHA-256 hash is stored. Each use *rotates* it. It lives in
  `localStorage` ("keep me signed in") or `sessionStorage` (this tab only).
- Every request re-checks that the user still exists and is enabled, so disabling an account takes effect
  immediately, not when the token expires.
- Changing or resetting a password revokes all refresh tokens.
- Login compares against a dummy hash for unknown users, and returns the same message for "no such user" and
  "wrong password", so neither timing nor wording reveals which accounts exist.
- There is deliberately **no public admin sign-up**. The first administrator is created from configuration.

## Media streaming

`GET /api/v1/tracks/{id}/audio` returns a `Resource`. Spring answers `Range` requests with `206 Partial Content`,
which is what lets the browser seek without downloading the whole file and lets a track start playing immediately.
Media URLs are public because an `<audio>` element cannot send an `Authorization` header; they contain only
database ids. Images and audio are cached for 30 days; image URLs carry a `?v=` version (the stored file's id), so
replacing a cover changes its URL and busts caches.

Uploads are checked three ways: size limit, magic bytes (`MediaSniffer`: MP3/M4A/OGG/FLAC/WAV and
JPG/PNG/WEBP/GIF), and a generated file name. The client's file name and content type are never trusted. SVG is
rejected on purpose (it can carry scripts).

## Frontend

React 18 and TypeScript (strict mode) with Vite and React Router (history routing; nginx falls back to `index.html`).

```
frontend/src/
├── types/        api.ts (interfaces mirroring the backend DTO records: Track, Album, Artist, Playlist, User, ...)
├── api/          http.ts (fetch client: in-memory access token, rotating refresh token, RFC 7807 errors, uploads)
│                 services.ts (one typed object per API area: authApi, catalogApi, libraryApi, playlistApi, adminApi)
├── context/      Auth, Player (single <audio> element, queue, Media Session), Library (playlists), Toast
├── components/   layout, player, cards, track rows, modals, admin kit
├── pages/        home, search, album, artist, playlist, liked, library, profile, auth pages, admin/*
├── hooks/        useAsync, usePaged, useLike, useDebounced, useRouteId
└── utils/        formatting and validation rules that mirror the backend
```

Pages that need an account sit behind `RequireAuth`; the catalogue and shared playlists are public. The access token
never touches storage; the refresh token lives in `localStorage` ("keep me signed in") or `sessionStorage`.
`src/types/api.ts` is the single place that describes API payloads; when a DTO in `backend/.../dto` changes, change the
matching interface and let `tsc` point at every screen that is affected. `npm run lint` runs the TypeScript compiler
(strict, no unused code) and then the extra static checks (imports/exports, icon names, API method names).

## Security headers

Every response carries `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src
'self' data: blob:; media-src 'self' blob:; ...`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, a
restrictive `Permissions-Policy`, and clickjacking protection. Fonts and icons are self-hosted, so nothing needs to be
allow-listed. Swagger UI (dev only) is excluded from the CSP because it needs inline scripts.

## Decisions

| Decision | Why |
|---|---|
| Audio on disk, not in MySQL | The original stored audio as `LONGBLOB` and sent it base64-encoded: it loaded whole files into memory, broke seeking and bloated backups. Files stream with range support and the database stays small. |
| Flyway owns the schema, `ddl-auto=none` | Reproducible, reviewable, reversible-by-new-migration changes. CI runs the migration on MySQL and validates entities against it. |
| JWT access + rotating refresh tokens | Stateless API calls, but sessions can still be revoked (logout, password change, disabled account). |
| No Lombok, DTO records | Fewer annotation-processor surprises; DTOs are immutable and validated. |
| History routing | Clean URLs (`/album/12`, `/reset-password?token=…`). nginx falls back to `index.html` for unknown paths. |
| Demo data is synthesized | The repository ships no copyrighted audio, yet the app is playable on first run. |
