# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Report them privately through GitHub's
*Security → Report a vulnerability* (private advisory) on this repository, or by email to the maintainers at
`security@your-domain.example` (replace with your real address before publishing). Include what you found, how to
reproduce it and the impact. You can expect an acknowledgement within a few days.

## What is in place

| Area | Measure |
|---|---|
| Passwords | BCrypt (cost 10); never logged or returned; length 8-64 with complexity rules |
| Sessions | 1-hour signed JWT access tokens; 30-day refresh tokens that rotate on every use; only SHA-256 hashes stored; revoked on logout, password change/reset and when an account is disabled |
| Account enumeration | Same response and similar timing for unknown user vs wrong password; forgot-password always answers `202` |
| Brute force | Per-client rate limit on `POST /auth/**` (default 30/min) with `429` + `Retry-After` |
| Authorisation | Role checks in the security chain (`/admin/**` needs `ADMIN`); ownership checks in services; other users' private resources answer `404` |
| Admin bootstrap | No public admin sign-up; the first admin is created from environment variables |
| Uploads | Size limits, magic-byte type detection, server-generated file names, path-traversal guard, SVG rejected |
| Browser | Strict CSP set by nginx for the web app (`default-src 'self'`, no inline script; inline `style` attributes only) and by Spring for API responses, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, frame-ancestors none; all UI text is rendered as text (no `innerHTML` with data), enforced by `npm run lint` |
| Transport | HSTS when served over HTTPS; terminate TLS at your proxy (see `docs/DEPLOYMENT.md`) |
| Operations | Only `/actuator/health` and `/info` are exposed; the container runs as a non-root user; production refuses to start without a JWT secret |
| Supply chain | Dependabot (Maven, npm, Actions, Docker) and CodeQL scans |

## Known trade-offs

- **The refresh token is kept in browser storage** so sessions survive a reload. The strict CSP is the main defence
  against script injection; there is no way to make browser-stored tokens immune to XSS. Choose "keep me signed in"
  off on shared computers (the token then lives only in that tab).
- **Media URLs are public** (the audio element can't send headers). They contain only numeric ids. If you need
  authenticated or licensed streaming, front the audio endpoint with signed URLs.
- **Rate limiting is per instance and in memory.** Use a shared limiter when running several instances.
- **Email verification is not required at sign-up.** Add it if your threat model needs it.

## Hardening checklist for production

- Generate `PLAYME_JWT_SECRET` with `openssl rand -base64 48`; rotate it if it may have leaked
- Use unique, strong database passwords; never publish port 3306
- Put the app behind HTTPS and a proxy that sets `X-Forwarded-*` itself
- Configure SMTP so reset links are emailed (not logged)
- Keep dependencies and the base image updated; review Dependabot PRs
- Back up database and media; rehearse a restore
