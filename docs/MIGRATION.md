# Migrating from the original PlayMe

This version is a ground-up rebuild of the original project (Spring Boot + a folder of static HTML pages).
This page explains what changed and how to bring existing data across.

## What changed, and why

| Area | Original | Now |
|---|---|---|
| Passwords | Stored in plain text and returned in API responses | BCrypt hashes, never returned |
| Authentication | None: every endpoint was open | JWT access tokens + rotating refresh tokens; roles `USER` / `ADMIN` |
| Admin access | Anyone could register as an admin | No public admin sign-up; the first admin comes from configuration |
| Audio and images | `LONGBLOB` columns, sent as base64 | Files on disk, streamed with HTTP range support |
| Schema | `ddl-auto=update` | Flyway migrations, `ddl-auto=none` |
| Frontend | 30+ HTML/JS/CSS page sets with duplicated logic and hard-coded `localhost:8080` URLs | One React single-page app, same-origin API calls, responsive, themeable |
| Player | Basic `<audio>` | Queue, shuffle, repeat, seeking, Now Playing, media keys |
| Playlists, likes, follows | Partly modelled, not usable | Implemented end to end |
| Password rules | 8-10 characters | 8-64 characters, at least one letter and one digit or special character |
| Errors | Stack traces / empty bodies | Consistent problem responses with stable codes |
| Tests, docs, CI, Docker | None | Included |

### Behaviour differences to be aware of

- **Passwords are re-hashed during migration**, so existing users keep their current password. Weak legacy passwords
  keep working for login; the new rules apply only when a password is set.
- **IDs are new.** Old integer ids are not preserved, so old bookmarked URLs won't match.
- **Track `duration`** is stored as whole seconds (it was a decimal).
- **Per-user "language" and "followed artist" lists** from the old `User` entity are not carried over. Language is now
  a filter on the home page and search; following artists is a feature of the artist page.
- **Album artwork**: the old albums had none, so the migration reuses the first track's cover.
- **Legacy playlists are not migrated** (the old implementation could not store them reliably).
- **Track `likes`** counters are reset; likes are now real per-user records (legacy favourites are migrated when the
  old join table is found).

### Endpoint mapping (approximate)

| Original (`/PlayMe/...`) | Now (`/api/v1/...`) |
|---|---|
| `GET /checkMail`, `GET /checkMobile` | `GET /auth/availability?email=` / `?mobile=` |
| `GET /login`, `POST /checkEmailLogin`, `GET /checkMobileLogin` | `POST /auth/login` (email **or** mobile) |
| `POST /user` | `POST /auth/register` |
| `GET /tracks`, `GET /artists` | `GET /tracks`, `GET /artists` (paged, filterable) |
| `GET /artist/tracks` | `GET /artists/{id}/tracks` |
| `GET /searchAlbums` | `GET /albums?q=`, `GET /search?q=` |
| `POST /data-transfer` (upload) | `POST /admin/tracks` (+ `/admin/artists`, `/admin/albums`) |
| admin sign-up / login | the admin signs in on the normal login page |

### Frontend mapping

| Original pages | Now |
|---|---|
| `Home`, `Home2` | `#/` |
| `Login`, `Login2` | `#/login` |
| `SignUp` … `SignUp7` | `#/register` (three steps: account, about you, finish) |
| `ForgotPassword*`, `ResetPassword` | `/forgot-password`, `/reset-password` |
| `Track`, `Artist`, `Album`, `SearchAlbum` | track rows and Now Playing, `#/artist/:id`, `#/album/:id`, search and the admin forms |
| `AdminLogin`, `AdminSignUp` | removed; admins use `#/login`, the dashboard is `#/admin` |
| `Demo.html` | removed |

The original sample MP3 is **not** included: it is a copyrighted recording. The dev profile generates original demo
songs instead.

## Moving your data

Use `scripts/migrate_legacy.py`. It reads the old database and writes into the new one, streaming audio and images out
of the BLOB columns into files.

1. **Back up** the old database (`mysqldump`) and note where your new media directory will be.
2. Restore the old database under a new name on the same MySQL server, e.g. `playme_old`.
3. Start the new application once so Flyway creates the schema (an empty database named `playme`), then stop it.
4. Install the helper libraries and rehearse with a dry run, which reads everything and writes nothing:

   ```bash
   pip install pymysql bcrypt
   python scripts/migrate_legacy.py --legacy-db playme_old --new-db playme \
     --media-dir ./data/media --host 127.0.0.1 --user root --password '…' --dry-run
   ```

5. Read the warnings (duplicate emails/mobiles/artist names are skipped, unsupported audio is reported), then run it
   again without `--dry-run`. The database part is a single transaction: if anything fails, nothing is committed and the
   files it wrote are removed.
6. Start the application. Check **Admin → Overview** for the counts. Any tracks reported as having no artist can be
   fixed from **Admin → Tracks → Edit**.

The script assumes the table and column names Spring Boot's default naming produced for the original entities
(`user`, `admin`, `artist`, `album`, `track`, `track_artist`, `user_favorites`; columns such as `userpassword`,
`trackimage`, `albumid_albumid`). If your database differs, the script stops with the MySQL error naming the missing
object; adjust the SQL at the top of the relevant method.

> **Rehearse first.** The script was tested against a fabricated database that follows those names, not against your
> data. A dry run on a copy is the way to be sure.
