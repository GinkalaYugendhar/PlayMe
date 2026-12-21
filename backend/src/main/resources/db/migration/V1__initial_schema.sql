-- PlayMe initial schema (MySQL 8+)
-- Media files (audio, covers, artist photos) live on disk / object storage; only their paths are stored here.

CREATE TABLE users (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    name             VARCHAR(100) NOT NULL,
    email            VARCHAR(190) NOT NULL,
    mobile           VARCHAR(20)  NULL,
    gender           VARCHAR(20)  NOT NULL,
    password_hash    VARCHAR(100) NOT NULL,
    role             VARCHAR(10)  NOT NULL,
    marketing_opt_in TINYINT(1)   NOT NULL DEFAULT 0,
    enabled          TINYINT(1)   NOT NULL DEFAULT 1,
    created_at       DATETIME(6)  NOT NULL,
    updated_at       DATETIME(6)  NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_mobile UNIQUE (mobile)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE artists (
    id         BIGINT        NOT NULL AUTO_INCREMENT,
    name       VARCHAR(190)  NOT NULL,
    bio        VARCHAR(2000) NULL,
    image_path VARCHAR(255)  NULL,
    created_at DATETIME(6)   NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_artists_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE albums (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    name         VARCHAR(200) NOT NULL,
    release_date DATE         NOT NULL,
    language     VARCHAR(40)  NOT NULL,
    cover_path   VARCHAR(255) NULL,
    created_at   DATETIME(6)  NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_albums_name (name),
    INDEX idx_albums_release (release_date)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE tracks (
    id                 BIGINT       NOT NULL AUTO_INCREMENT,
    title              VARCHAR(200) NOT NULL,
    duration_seconds   INT          NOT NULL,
    genre              VARCHAR(60)  NULL,
    language           VARCHAR(40)  NOT NULL,
    album_id           BIGINT       NULL,
    cover_path         VARCHAR(255) NULL,
    audio_path         VARCHAR(255) NOT NULL,
    audio_content_type VARCHAR(60)  NOT NULL,
    audio_size         BIGINT       NOT NULL,
    play_count         BIGINT       NOT NULL DEFAULT 0,
    like_count         BIGINT       NOT NULL DEFAULT 0,
    created_at         DATETIME(6)  NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_tracks_album FOREIGN KEY (album_id) REFERENCES albums (id) ON DELETE SET NULL,
    INDEX idx_tracks_album (album_id),
    INDEX idx_tracks_language (language),
    INDEX idx_tracks_genre (genre),
    INDEX idx_tracks_created (created_at),
    INDEX idx_tracks_plays (play_count)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE track_artists (
    track_id  BIGINT NOT NULL,
    artist_id BIGINT NOT NULL,
    PRIMARY KEY (track_id, artist_id),
    CONSTRAINT fk_track_artists_track FOREIGN KEY (track_id) REFERENCES tracks (id) ON DELETE CASCADE,
    CONSTRAINT fk_track_artists_artist FOREIGN KEY (artist_id) REFERENCES artists (id) ON DELETE CASCADE,
    INDEX idx_track_artists_artist (artist_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE favorites (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    user_id    BIGINT      NOT NULL,
    track_id   BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_favorites UNIQUE (user_id, track_id),
    CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_favorites_track FOREIGN KEY (track_id) REFERENCES tracks (id) ON DELETE CASCADE,
    INDEX idx_favorites_user_created (user_id, created_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE artist_follows (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    user_id    BIGINT      NOT NULL,
    artist_id  BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_artist_follows UNIQUE (user_id, artist_id),
    CONSTRAINT fk_follows_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_follows_artist FOREIGN KEY (artist_id) REFERENCES artists (id) ON DELETE CASCADE,
    INDEX idx_follows_artist (artist_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE playlists (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(500) NULL,
    owner_id    BIGINT       NOT NULL,
    shared      TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  DATETIME(6)  NOT NULL,
    updated_at  DATETIME(6)  NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_playlists_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_playlists_owner (owner_id, updated_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE playlist_tracks (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    playlist_id BIGINT      NOT NULL,
    track_id    BIGINT      NOT NULL,
    position    INT         NOT NULL,
    added_at    DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_playlist_tracks UNIQUE (playlist_id, track_id),
    CONSTRAINT fk_playlist_tracks_playlist FOREIGN KEY (playlist_id) REFERENCES playlists (id) ON DELETE CASCADE,
    CONSTRAINT fk_playlist_tracks_track FOREIGN KEY (track_id) REFERENCES tracks (id) ON DELETE CASCADE,
    INDEX idx_playlist_tracks_track (track_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE play_history (
    id             BIGINT      NOT NULL AUTO_INCREMENT,
    user_id        BIGINT      NOT NULL,
    track_id       BIGINT      NOT NULL,
    last_played_at DATETIME(6) NOT NULL,
    plays          INT         NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_play_history UNIQUE (user_id, track_id),
    CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_history_track FOREIGN KEY (track_id) REFERENCES tracks (id) ON DELETE CASCADE,
    INDEX idx_history_user_played (user_id, last_played_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE refresh_tokens (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    user_id    BIGINT      NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    revoked    TINYINT(1)  NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_refresh_user (user_id),
    INDEX idx_refresh_expires (expires_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE password_reset_tokens (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    user_id    BIGINT      NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    used       TINYINT(1)  NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_reset_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_reset_expires (expires_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
