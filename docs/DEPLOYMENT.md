# Deployment

## Docker Compose on one server

```bash
git clone <your repository> playme && cd playme
cp .env.example .env
nano .env        # set every secret; see the table below
docker compose up -d --build
docker compose logs -f app       # wait for "Started PlaymeApplication"
```

The stack is the application plus MySQL 8, with two named volumes: `db-data` (database) and `media` (audio and
images). The app waits for MySQL to be healthy, applies the Flyway migrations, and creates the first administrator from
`PLAYME_ADMIN_EMAIL` / `PLAYME_ADMIN_PASSWORD` if that account doesn't exist.

### Pre-flight checklist

- [ ] `PLAYME_JWT_SECRET` is a long random value (`openssl rand -base64 48`). The app won't start without one.
- [ ] `MYSQL_ROOT_PASSWORD` and `MYSQL_PASSWORD` are unique and strong
- [ ] `PLAYME_ADMIN_PASSWORD` is strong; **sign in and change it** (Settings → Password), then remove it from `.env`
- [ ] `PLAYME_PUBLIC_URL` is the public `https://…` address (used in password-reset emails)
- [ ] SMTP is configured (`SPRING_MAIL_*`), otherwise reset links only appear in the log
- [ ] TLS is terminated in front of the app (below)
- [ ] Backups of the database **and** the `media` volume are scheduled and a restore has been rehearsed
- [ ] Port 3306 is *not* published to the internet (the compose file doesn't publish it)

## Reverse proxy and TLS

Run the app behind a proxy that terminates HTTPS. The app honours `X-Forwarded-*` headers
(`server.forward-headers-strategy=framework`), which keeps redirects, HSTS and the per-client
rate limiter correct. Make sure your proxy **sets** these headers (it must not pass client-supplied ones through).

Example nginx server block:

```nginx
server {
  listen 443 ssl http2;
  server_name music.example.com;
  ssl_certificate     /etc/letsencrypt/live/music.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/music.example.com/privkey.pem;

  client_max_body_size 60m;            # uploads: the app allows 50 MB audio + artwork

  location / {
    proxy_pass         http://127.0.0.1:8080;
    proxy_set_header   Host              $host;
    proxy_set_header   X-Real-IP         $remote_addr;
    proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header   X-Forwarded-Proto $scheme;
    proxy_buffering    off;              # smoother audio streaming
  }
}
server { listen 80; server_name music.example.com; return 301 https://$host$request_uri; }
```

Caddy equivalent: `music.example.com { reverse_proxy 127.0.0.1:8080 }` (Caddy sets the forwarded headers itself).

## Health and monitoring

| Endpoint | Use |
|---|---|
| `/actuator/health/liveness` | Is the process alive? (the Docker `HEALTHCHECK` uses it) |
| `/actuator/health/readiness` | Ready for traffic (database reachable)? |
| `/actuator/health` | Aggregate status |

Other actuator endpoints are blocked at the security layer. Logs go to stdout in plain text, which every container
platform collects. Increase detail temporarily with `LOGGING_LEVEL_COM_JSP_PLAYME=DEBUG`.

## Upgrading

1. Back up the database and media.
2. `git pull && docker compose up -d --build`. New Flyway migrations run automatically at startup.
3. Check `docker compose logs backend` and the web app at your public URL.

Rolling back code is safe as long as no new migration was applied. If one was, restore the database backup taken in
step 1 (migrations are forward-only).

## Running without Docker

```bash
(cd backend && ./mvnw -DskipTests package)
export SPRING_PROFILES_ACTIVE=prod PLAYME_JWT_SECRET=... DB_URL=... DB_USERNAME=... DB_PASSWORD=... \
       PLAYME_MEDIA_DIR=/var/lib/playme/media PLAYME_ADMIN_EMAIL=... PLAYME_ADMIN_PASSWORD=...
java -jar backend/target/playme-1.0.0.jar

(cd frontend && npm ci && npm run build)    # static files in frontend/dist
```

Serve `frontend/dist` with any web server, with two rules: unknown paths fall back to `index.html` (the app uses
clean URLs), and `/api/` is proxied to the Spring Boot port (keep `Range` headers, allow 60 MB request bodies, send
`X-Forwarded-For`). `frontend/nginx.conf` is a complete example.

Run it under systemd (or similar) as an unprivileged user with write access to `PLAYME_MEDIA_DIR`.

## Scaling out

One instance comfortably serves a small to medium catalogue. To run several instances:

- **Media**: all instances must see the same files. Mount shared storage at `PLAYME_MEDIA_DIR`, or implement
  `com.jsp.playme.storage.StorageService` for object storage (S3, GCS, …) and serve media through a CDN. The interface has
  four methods and `LocalStorageService` is the reference implementation.
- **Rate limiting** is in memory per instance. Put a shared limiter (gateway, WAF or Redis-based) in front.
- **Everything else is stateless**: sessions are JWTs, and refresh tokens live in MySQL.
- Scheduled cleanup (`TokenCleanupJob`) is idempotent, so running it on every instance is harmless.

## Security notes for operators

- Keep `PLAYME_JWT_SECRET` out of version control. Rotating it signs everyone out (they can sign in again).
- Media URLs are public by design (the browser's audio player can't send headers). If your licensing needs
  authenticated streaming, serve media through your own signed-URL layer in front of `/api/v1/tracks/*/audio`.
- Keep the base image, JDK and dependencies current. Dependabot is configured in `.github/dependabot.yml`.
