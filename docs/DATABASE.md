# Database

MySQL 8, schema managed by [Flyway](https://flywaydb.org). The migrations in
`src/main/resources/db/migration` are the source of truth; Hibernate never alters the schema
(`spring.jpa.hibernate.ddl-auto=none`).

```mermaid
erDiagram
  users ||--o{ playlists : owns
  users ||--o{ favorites : likes
  users ||--o{ artist_follows : follows
  users ||--o{ play_history : plays
  users ||--o{ refresh_tokens : "signs in with"
  users ||--o{ password_reset_tokens : requests
  artists ||--o{ artist_follows : "followed by"
  artists }o--o{ tracks : "track_artists"
  albums ||--o{ tracks : contains
  tracks ||--o{ favorites : "liked in"
  tracks ||--o{ play_history : "played in"
  playlists ||--o{ playlist_tracks : holds
  tracks ||--o{ playlist_tracks : "listed in"
```

## Tables

| Table | Purpose | Notes |
|---|---|---|
| `users` | Accounts | `email` and `mobile` unique; `password_hash` is BCrypt; `role` is `USER` or `ADMIN` |
| `artists` | Artists | `name` unique (case-insensitive collation); `image_path` points into the media store |
| `albums` | Albums | Artists are derived from the album's tracks |
| `tracks` | Songs | `audio_path`, `cover_path` are relative paths; `play_count` and `like_count` are denormalised counters updated atomically |
| `track_artists` | Track ↔ artist (many-to-many) | A track can have several artists |
| `favorites` | Liked songs | Unique per (user, track) |
| `artist_follows` | Followed artists | Unique per (user, artist) |
| `playlists`, `playlist_tracks` | Playlists and their ordered tracks | `shared` = anyone with the link can open it; `position` is the order |
| `play_history` | One row per (user, track): last played time and play count | Drives *recently played* |
| `refresh_tokens` | Hashed refresh tokens | Expired tokens are purged nightly |
| `password_reset_tokens` | Hashed single-use reset tokens | Valid 30 minutes, purged nightly |

Media files are **not** in the database. Only their relative paths are (for example `audio/3f2c….mp3`). The files live
under `PLAYME_MEDIA_DIR`.

## Conventions

- Primary keys are `BIGINT AUTO_INCREMENT`; timestamps are `DATETIME(6)` in UTC.
- Foreign keys use `ON DELETE CASCADE` for dependent rows (likes, playlist entries, tokens) and `ON DELETE SET NULL`
  for `tracks.album_id`. The application also deletes dependents explicitly so behaviour is the same on every database
  used in tests.
- `utf8mb4` everywhere.

## Changing the schema

1. Add a **new** file `V2__short_description.sql` (never edit one that has been applied anywhere).
2. Update the entity.
3. Run `./mvnw verify`. CI runs the migrations on a real MySQL and validates every entity against the result
   (`spring.jpa.hibernate.ddl-auto=validate`), so a mismatch fails the build.

## Backups

Back up **both** the database and the media directory, and take them at roughly the same time:

```bash
docker compose exec db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction playme' > playme-$(date +%F).sql
docker run --rm -v <folder>_media:/data -v "$PWD":/backup alpine tar czf /backup/media-$(date +%F).tgz -C /data .
```

(`<folder>` is the name of the directory containing `docker-compose.yml`; `docker volume ls` shows the exact name.)

Restore by loading the dump into an empty database and extracting the archive into the media volume.
