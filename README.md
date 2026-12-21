<div align="center">

<img src="frontend/public/logo.png" alt="PlayMe logo" width="96">

# PlayMe

**A music streaming platform: React + TypeScript web app, Spring Boot API, MySQL.**

![Java 17](https://img.shields.io/badge/Java-17-orange)
![Spring Boot 3.4](https://img.shields.io/badge/Spring%20Boot-3.4-6db33f)
![React 18](https://img.shields.io/badge/React-18-61dafb)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178c6)
![MySQL 8](https://img.shields.io/badge/MySQL-8-4479a1)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

## Features

- **Listening:** persistent player with queue, shuffle, repeat and seek; HTTP range streaming; media-key / lock-screen
  controls; likes, followed artists, recently played; home feed filterable by language; search; browse by language and genre
- **Playlists:** create, edit, delete; add from any track menu; share a read-only link
- **Accounts:** sign up with live validation and password-strength meter; log in with email or mobile; "keep me signed in";
  silent session renewal; password reset by email; profile; delete account
- **Administration:** dashboard, upload tracks with progress, manage artists, albums, tracks and users
- **Security:** BCrypt, short-lived JWT + rotating refresh tokens, strict CSP, magic-byte upload validation, auth rate
  limiting (see [SECURITY.md](SECURITY.md))

## Quick start

### Docker (recommended)

```bash
cp .env.example .env
# edit .env: MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD, PLAYME_JWT_SECRET (openssl rand -base64 48),
# PLAYME_ADMIN_EMAIL / PLAYME_ADMIN_PASSWORD for your first administrator
docker compose up --build
```

Open <http://localhost:8080>, sign in as the administrator and upload music from **Admin -> Tracks**.
Three containers run: `db` (MySQL 8.4), `backend` (Spring Boot) and `frontend` (nginx serving the React build and
proxying `/api`). Only the frontend port is published.

### Local development

Requirements: JDK 17+, MySQL 8, Node 20+ (the web app is TypeScript; `npm install` brings the compiler).

```sql
CREATE DATABASE playme CHARACTER SET utf8mb4;
CREATE USER 'playme'@'localhost' IDENTIFIED BY 'playme';
GRANT ALL PRIVILEGES ON playme.* TO 'playme'@'localhost';
```

```bash
# terminal 1: API on http://localhost:8080
cd backend && ./mvnw spring-boot:run

# terminal 2: React app on http://localhost:5173 (proxies /api to :8080)
cd frontend && npm install && npm run dev
```

The dev profile creates the schema (Flyway), an administrator `admin@playme.local` / `Admin#12345` and a small demo
catalogue of generated songs. Swagger UI: <http://localhost:8080/swagger-ui.html>. Password-reset emails are written to
the backend log when no SMTP server is configured (look for `[mail disabled] Password reset ...`).

## Configuration

All backend settings are environment variables; see [`.env.example`](.env.example) and
[`backend/src/main/resources/application.properties`](backend/src/main/resources/application.properties).

| Variable | Required | Purpose |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | prod: yes | `dev` (demo data, Swagger) or `prod` |
| `PLAYME_JWT_SECRET` | prod: yes | Token signing key, 32+ characters |
| `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` | yes | JDBC connection to MySQL |
| `PLAYME_ADMIN_EMAIL` / `PLAYME_ADMIN_PASSWORD` | no | First administrator, created on startup if missing |
| `PLAYME_MEDIA_DIR` | no | Where audio and images are stored (back this up) |
| `PLAYME_PUBLIC_URL` | no | Base URL used in password-reset links |
| `PLAYME_CORS_ORIGINS` | no | Only needed if the web app is served from another origin than the API |
| `SPRING_MAIL_HOST` (+ `_PORT`, `_USERNAME`, `_PASSWORD`) | no | SMTP for real reset emails |

Frontend (only for unusual setups): `VITE_PROXY_TARGET` (dev proxy target) and `VITE_API_BASE_URL` (API on another origin).

## Project layout

```
playme/
├── backend/                 Spring Boot API (config, security, domain, repository, service, web, dto, storage, mail)
│   └── src/main/resources/db/migration/   Flyway migrations (schema source of truth)
├── frontend/                React + TypeScript + Vite app (api, types, context, components, pages, hooks, utils), nginx.conf, Dockerfile
├── docs/                    architecture, API, database, deployment, testing, migration
├── docker-compose.yml       MySQL + backend + frontend
└── .github/workflows/       CI (backend H2 + MySQL, frontend, Docker builds), CodeQL
```

## Development

```bash
cd backend  && ./mvnw verify                          # unit + integration tests (H2), coverage in target/site/jacoco
cd frontend && npm ci && npm run lint && npm test    # type check + static checks + unit tests
cd frontend && npm run build                          # type check, then production bundle in dist/
```

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Database](docs/DATABASE.md) ·
[Deployment](docs/DEPLOYMENT.md) · [Testing](docs/TESTING.md) · [Migration](docs/MIGRATION.md) ·
[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

MIT, see [LICENSE](LICENSE). Third-party assets: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
