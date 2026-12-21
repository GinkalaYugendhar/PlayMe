# API reference

Interactive documentation (Swagger UI) is available at `/swagger-ui.html` when running with the dev profile.
All paths below are relative to `/api/v1`.

## Conventions

- **JSON** in and out (`Content-Type: application/json`). Uploads use `multipart/form-data` (see below).
- **Authentication**: `Authorization: Bearer <accessToken>`. "Public" endpoints work without it; endpoints marked
  *optional* return personal flags (such as `liked`) when a valid token is present.
- **Errors** use RFC 7807 with a stable `code`:

  ```json
  { "status": 400, "title": "Bad Request", "detail": "Some fields are invalid.",
    "code": "validation_failed", "errors": { "password": "Use 8-64 characters with ..." } }
  ```

  | Status | Typical `code` values |
  |---|---|
  | 400 | `validation_failed`, `bad_request`, `unsupported_media`, `wrong_password`, `same_password`, `self_change`, `invalid_token`, `audio_required`, `playlist_limit` |
  | 401 | `unauthorized` (also returned for a wrong password at login) |
  | 403 | `forbidden` |
  | 404 | `not_found` (also used for other people's private playlists) |
  | 409 | `email_taken`, `mobile_taken`, `artist_exists`, `artist_has_tracks`, `already_in_playlist` |
  | 413 | `file_too_large` |
  | 429 | `rate_limited` (sent with `Retry-After`) |

- **Pagination**: `?page=0&size=24` (size capped at 100). Responses:
  `{ "content": [...], "page": 0, "size": 24, "totalElements": 120, "totalPages": 5 }`.
- **Rate limit**: `POST /auth/**` is limited per client address (default 30 per minute).

## Endpoints

### Authentication (public)

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Create an account → `201` with tokens |
| POST | `/auth/login` | `{identifier, password}`: identifier is an email or mobile number |
| POST | `/auth/refresh` | `{refreshToken}` → new token pair (the old refresh token is revoked) |
| POST | `/auth/logout` | `{refreshToken}` → `204` |
| POST | `/auth/forgot-password` | `{email}` → always `202`, whether or not the email exists |
| POST | `/auth/reset-password` | `{token, newPassword}` (token from the emailed link, valid 30 minutes, single use) |
| GET | `/auth/availability?email=&mobile=` | `{emailTaken, mobileTaken}` for the sign-up form |

### Account (signed in)

| Method | Path | Description |
|---|---|---|
| GET | `/me` | Current profile |
| PUT | `/me` | Update name, mobile, gender, marketing opt-in |
| PUT | `/me/password` | `{currentPassword, newPassword}`; signs out all sessions |
| DELETE | `/me` | `{password}`; deletes the account and its data (not allowed for admins) |

### Catalogue (public; personal flags when signed in)

| Method | Path | Description |
|---|---|---|
| GET | `/home?language=` | Home feed: recent (signed in), popular, newest, artists, albums |
| GET | `/catalog/facets` | Available languages and genres |
| GET | `/search?q=` | Songs, artists, albums (needs 2+ characters) |
| GET | `/tracks?q=&language=&genre=&sort=newest\|popular\|title` | Paged tracks |
| GET | `/tracks/{id}` | One track |
| POST | `/tracks/{id}/play` | Count a play (the web app calls it after ~10 s of listening); also feeds *recently played* |
| GET | `/artists?q=` · `/artists/{id}` · `/artists/{id}/tracks` | Artists (detail includes popular tracks, albums, followers) |
| GET | `/albums?q=&language=` · `/albums/{id}` | Albums (detail includes tracks) |

### Media (public)

| Method | Path | Description |
|---|---|---|
| GET | `/tracks/{id}/audio` | Audio stream; supports `Range` (`206 Partial Content`) |
| GET | `/tracks/{id}/cover` · `/albums/{id}/cover` · `/artists/{id}/image` | Artwork (404 if none) |

### Library (signed in)

| Method | Path | Description |
|---|---|---|
| GET | `/me/favorites?page=&size=` | Liked songs, newest first |
| PUT / DELETE | `/me/favorites/{trackId}` | Like / unlike (both idempotent) |
| GET | `/me/following` | Followed artists |
| PUT / DELETE | `/me/following/{artistId}` | Follow / unfollow (idempotent) |
| GET | `/me/recent?limit=` | Recently played tracks |

### Playlists

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/playlists` | user | My playlists (summaries) |
| POST | `/playlists` | user | `{name, description, shared}` |
| GET | `/playlists/{id}` | optional | Owner, or anyone when `shared`; otherwise `404` |
| PUT | `/playlists/{id}` | owner | Update |
| DELETE | `/playlists/{id}` | owner | Delete |
| POST | `/playlists/{id}/tracks` | owner | `{trackId}`; `409 already_in_playlist` if present |
| DELETE | `/playlists/{id}/tracks/{trackId}` | owner | Remove |

### Administration (role `ADMIN`)

| Method | Path | Description |
|---|---|---|
| GET | `/admin/stats` | Users, tracks, artists, albums, playlists, total plays |
| GET | `/admin/users?q=&page=&size=` | Users |
| PATCH | `/admin/users/{id}/enabled` | `{enabled}`; disabling signs the user out everywhere. You can't change your own status |
| POST / PUT | `/admin/artists[/{id}]` | multipart: `data` (JSON) + optional `image` |
| DELETE | `/admin/artists/{id}` | `409` if the artist is the only artist on some track |
| POST / PUT | `/admin/albums[/{id}]` | multipart: `data` (JSON) + optional `cover` |
| DELETE | `/admin/albums/{id}` | Tracks are kept as singles |
| POST | `/admin/tracks` | multipart: `data` (JSON) + `audio` + optional `cover` |
| PUT | `/admin/tracks/{id}` | multipart: `data` + optional `audio`, `cover` (replace files) |
| DELETE | `/admin/tracks/{id}` | Also removes it from playlists and likes, and deletes its files |

### Operations

| Path | Description |
|---|---|
| `/actuator/health` (+ `/liveness`, `/readiness`) | Public health checks. All other actuator endpoints are blocked |

## Examples

```bash
# Sign in
curl -s localhost:8080/api/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"identifier":"admin@playme.local","password":"Admin#12345"}'
TOKEN=...   # accessToken from the response

# Create an artist, then upload a track (note: the JSON part must carry its own content type)
curl -s localhost:8080/api/v1/admin/artists -H "Authorization: Bearer $TOKEN" \
  -F 'data={"name":"Aurora Vale","bio":"Dream pop"};type=application/json' -F 'image=@artist.jpg'

curl -s localhost:8080/api/v1/admin/tracks -H "Authorization: Bearer $TOKEN" \
  -F 'data={"title":"Platform Nine","durationSeconds":214,"genre":"Dream pop","language":"English","albumId":null,"artistIds":[1]};type=application/json' \
  -F 'audio=@song.mp3' -F 'cover=@cover.png'

# Seek: the server answers a byte range with 206
curl -si localhost:8080/api/v1/tracks/1/audio -H 'Range: bytes=0-99' | head -n 8
```

## Validation rules

| Field | Rule |
|---|---|
| Password | 8-64 characters, at least one letter and one digit or one of `# ? ! & @ $ % ^ * _ -` |
| Mobile | optional, 7-15 digits with an optional leading `+` (spaces and dashes are stripped) |
| Email | valid address, up to 190 characters; stored lower-cased |
| Playlist name | 1-100 characters; description up to 500 |
| Track | title ≤ 200, duration 1-86,400 s, language required, 1+ artists |
| Uploads | audio ≤ 50 MB (MP3, M4A, OGG, FLAC, WAV); images ≤ 5 MB (JPG, PNG, WEBP, GIF) |
