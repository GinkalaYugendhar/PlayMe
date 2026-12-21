#!/usr/bin/env python3
"""
Migrate data from the ORIGINAL PlayMe database (audio stored as LONGBLOB, plaintext passwords)
into the new schema (files on disk, bcrypt hashes).

    pip install pymysql bcrypt
    python scripts/migrate_legacy.py --legacy-db playme_old --new-db playme --media-dir ./data/media \
        --host localhost --user root --password secret [--dry-run]

Prerequisites
  * Start the new application once so Flyway creates the new schema, then stop it.
  * Both databases live on the same MySQL server (the old one can be restored from a dump under a new name).
  * Take backups of both databases first.

What is migrated
  admins -> users (role ADMIN)      users -> users (password re-hashed with bcrypt)
  artists (+ photo)                 albums
  tracks (+ cover, + audio files)   track<->artist links
  favourites (best effort, if the legacy join table is found)

What is NOT migrated: legacy playlists (the old implementation could not store them reliably) and the old
per-user "language" and followed-artist lists. Legacy table/column names are the ones Spring Boot's default
naming produced for the original entities; the script stops with a clear message if one is missing.
"""
import argparse
import os
import re
import sys
import uuid

try:
    import bcrypt
    import pymysql
    import pymysql.cursors
except ImportError:  # pragma: no cover
    sys.exit("Missing dependencies. Run: pip install pymysql bcrypt")

AUDIO_SIGNATURES = [
    (lambda h: h[:3] == b"ID3" or (len(h) > 1 and h[0] == 0xFF and (h[1] & 0xE0) == 0xE0 and (h[1] & 0x06) != 0), "audio/mpeg", "mp3"),
    (lambda h: h[:4] == b"OggS", "audio/ogg", "ogg"),
    (lambda h: h[:4] == b"fLaC", "audio/flac", "flac"),
    (lambda h: h[:4] == b"RIFF" and h[8:12] == b"WAVE", "audio/wav", "wav"),
    (lambda h: h[4:8] == b"ftyp", "audio/mp4", "m4a"),
]
IMAGE_SIGNATURES = [
    (lambda h: h[:3] == b"\xff\xd8\xff", "image/jpeg", "jpg"),
    (lambda h: h[:4] == b"\x89PNG", "image/png", "png"),
    (lambda h: h[:4] == b"GIF8", "image/gif", "gif"),
    (lambda h: h[:4] == b"RIFF" and h[8:12] == b"WEBP", "image/webp", "webp"),
]
GENDERS = {
    "man": "MAN", "male": "MAN", "m": "MAN", "woman": "WOMAN", "female": "WOMAN", "f": "WOMAN",
    "non-binary": "NON_BINARY", "nonbinary": "NON_BINARY", "non binary": "NON_BINARY",
    "prefer not to say": "PREFER_NOT_TO_SAY",
}


def sniff(data, signatures):
    head = bytes(data[:16]) if data else b""
    for test, content_type, ext in signatures:
        if test(head):
            return content_type, ext
    return None


class Migration:
    def __init__(self, args):
        self.args = args
        self.media = os.path.abspath(args.media_dir)
        self.written = []
        self.warnings = []
        self.stats = {}

    def connect(self, db, streaming=False):
        return pymysql.connect(host=self.args.host, port=self.args.port, user=self.args.user, password=self.args.password,
                               database=db, charset="utf8mb4", autocommit=False,
                               cursorclass=pymysql.cursors.SSDictCursor if streaming else pymysql.cursors.DictCursor)

    def warn(self, message):
        self.warnings.append(message)
        print(f"  warning: {message}")

    def count(self, key):
        self.stats[key] = self.stats.get(key, 0) + 1

    def store(self, data, kind, signatures):
        found = sniff(data, signatures)
        if not found:
            return None
        content_type, ext = found
        relative = f"{'audio' if kind == 'audio' else 'images'}/{uuid.uuid4()}.{ext}"
        if not self.args.dry_run:
            path = os.path.join(self.media, relative)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as handle:
                handle.write(data)
            self.written.append(path)
        return relative, content_type, len(data)

    def rollback_files(self):
        for path in self.written:
            try:
                os.remove(path)
            except OSError:
                pass

    @staticmethod
    def hash_password(plain):
        raw = (plain or "").encode("utf-8")[:72]  # bcrypt only uses the first 72 bytes
        return bcrypt.hashpw(raw, bcrypt.gensalt(10)).decode("ascii")

    # ---- steps -------------------------------------------------------------------------------------

    def users(self, old, new):
        print("Users and admins")
        emails, mobiles = set(), set()
        with new.cursor() as cur:
            cur.execute("select lower(email) as e, mobile as m from users")
            for r in cur.fetchall():
                emails.add(r["e"])
                if r["m"]:
                    mobiles.add(r["m"])
        mapping = {}

        def insert(name, email, mobile, gender, password, role):
            email = (email or "").strip().lower()
            if not email or email in emails:
                self.warn(f"skipped {role.lower()} with missing/duplicate email: {email or '(empty)'}")
                return None
            mobile = re.sub(r"[\s\-()]", "", mobile or "") or None
            if mobile and (mobile in mobiles or not re.fullmatch(r"\+?[0-9]{7,15}", mobile)):
                self.warn(f"{email}: mobile {mobile} is invalid or already used; stored without a mobile number")
                mobile = None
            g = GENDERS.get((gender or "").strip().lower(), "PREFER_NOT_TO_SAY" if not gender else "SOMETHING_ELSE")
            with new.cursor() as cur:
                cur.execute(
                    "insert into users (name, email, mobile, gender, password_hash, role, marketing_opt_in, enabled, created_at, updated_at) "
                    "values (%s,%s,%s,%s,%s,%s,0,1,utc_timestamp(6),utc_timestamp(6))",
                    ((name or email.split("@")[0])[:100], email, mobile, g, self.hash_password(password), role))
                new_id = cur.lastrowid
            emails.add(email)
            if mobile:
                mobiles.add(mobile)
            self.count(role.lower() + "s")
            return new_id

        with old.cursor() as cur:
            cur.execute("select userid, username, useremail, userpassword, usermobile, usergender from `user`")
            for row in cur.fetchall():
                new_id = insert(row["username"], row["useremail"], row["usermobile"], row["usergender"], row["userpassword"], "USER")
                if new_id:
                    mapping[row["userid"]] = new_id
            try:
                cur.execute("select adminemail, adminpassword from admin")
                for row in cur.fetchall():
                    insert("Administrator", row["adminemail"], None, None, row["adminpassword"], "ADMIN")
            except pymysql.err.ProgrammingError:
                self.warn("legacy table `admin` not found; no administrators migrated")
        return mapping

    def artists(self, old, new):
        print("Artists")
        mapping, names = {}, set()
        with new.cursor() as cur:
            cur.execute("select lower(name) as n from artists")
            names.update(r["n"] for r in cur.fetchall())
        with old.cursor() as cur:
            cur.execute("select artistid, artistname, artistimage from artist")
            for row in cur.fetchall():
                name = (row["artistname"] or "").strip()[:190]
                if not name or name.lower() in names:
                    self.warn(f"skipped artist with missing/duplicate name: {name or '(empty)'}")
                    continue
                image = self.store(row["artistimage"], "image", IMAGE_SIGNATURES) if row["artistimage"] else None
                with new.cursor() as ncur:
                    ncur.execute("insert into artists (name, bio, image_path, created_at) values (%s,NULL,%s,utc_timestamp(6))",
                                 (name, image[0] if image else None))
                    mapping[row["artistid"]] = ncur.lastrowid
                names.add(name.lower())
                self.count("artists")
        return mapping

    def albums(self, old, new):
        print("Albums")
        mapping = {}
        with old.cursor() as cur:
            cur.execute("select albumid, albumname, releasedate, language from album")
            for row in cur.fetchall():
                release = row["releasedate"].date() if hasattr(row["releasedate"], "date") else row["releasedate"]
                with new.cursor() as ncur:
                    ncur.execute("insert into albums (name, release_date, language, cover_path, created_at) values (%s,%s,%s,NULL,utc_timestamp(6))",
                                 ((row["albumname"] or "Untitled")[:200], release or "2000-01-01", (row["language"] or "Unknown")[:40]))
                    mapping[row["albumid"]] = ncur.lastrowid
                self.count("albums")
        return mapping

    def tracks(self, albums, new):
        print("Tracks (streaming audio out of the database; this can take a while)")
        mapping = {}
        stream = self.connect(self.args.legacy_db, streaming=True)
        try:
            with stream.cursor() as cur:
                cur.execute("select trackid, trackname, duration, type, language, albumid_albumid, trackimage, audio from track")
                for row in cur:
                    audio = self.store(row["audio"], "audio", AUDIO_SIGNATURES) if row["audio"] else None
                    if not audio:
                        self.warn(f"track {row['trackid']} ({row['trackname']}): audio missing or in an unsupported format; skipped")
                        continue
                    cover = self.store(row["trackimage"], "image", IMAGE_SIGNATURES) if row["trackimage"] else None
                    with new.cursor() as ncur:
                        ncur.execute(
                            "insert into tracks (title, duration_seconds, genre, language, album_id, cover_path, audio_path, audio_content_type, "
                            "audio_size, play_count, like_count, created_at) values (%s,%s,%s,%s,%s,%s,%s,%s,%s,0,0,utc_timestamp(6))",
                            ((row["trackname"] or "Untitled")[:200], max(1, int(round(row["duration"] or 0))), ((row["type"] or "")[:60] or None),
                             (row["language"] or "Unknown")[:40], albums.get(row["albumid_albumid"]), cover[0] if cover else None,
                             audio[0], audio[1], audio[2]))
                        mapping[row["trackid"]] = ncur.lastrowid
                    self.count("tracks")
        finally:
            stream.close()
        return mapping

    def links(self, old, new, artists, tracks):
        print("Track <-> artist links")
        with old.cursor() as cur:
            cur.execute("select artistid, trackid from track_artist")
            for row in cur.fetchall():
                a, t = artists.get(row["artistid"]), tracks.get(row["trackid"])
                if a and t:
                    with new.cursor() as ncur:
                        ncur.execute("insert ignore into track_artists (track_id, artist_id) values (%s,%s)", (t, a))
                    self.count("track-artist links")
        # tracks without any artist would show as "unknown"; tell the operator
        with new.cursor() as cur:
            cur.execute("select count(*) as n from tracks t where not exists (select 1 from track_artists ta where ta.track_id = t.id)")
            orphans = cur.fetchone()["n"]
        if orphans:
            self.warn(f"{orphans} migrated track(s) have no artist; assign one in the admin area")

    def covers(self, new):
        # Legacy albums had no artwork: reuse the first track's cover so album pages are not blank.
        with new.cursor() as cur:
            cur.execute("update albums a set cover_path = (select t.cover_path from tracks t where t.album_id = a.id and t.cover_path is not null "
                        "order by t.id limit 1) where a.cover_path is null")

    def favourites(self, old, new, users, tracks):
        print("Favourites (best effort)")
        try:
            with old.cursor() as cur:
                cur.execute("select user_userid, favorites_trackid from user_favorites")
                rows = cur.fetchall()
        except pymysql.err.ProgrammingError:
            self.warn("legacy favourites table not found; skipped")
            return
        for row in rows:
            u, t = users.get(row["user_userid"]), tracks.get(row["favorites_trackid"])
            if u and t:
                with new.cursor() as ncur:
                    ncur.execute("insert ignore into favorites (user_id, track_id, created_at) values (%s,%s,utc_timestamp(6))", (u, t))
                    if ncur.rowcount:
                        ncur.execute("update tracks set like_count = like_count + 1 where id = %s", (t,))
                        self.count("favourites")

    def run(self):
        old, new = self.connect(self.args.legacy_db), self.connect(self.args.new_db)
        try:
            with new.cursor() as cur:
                cur.execute("select count(*) as n from tracks")
                if cur.fetchone()["n"] and not self.args.force:
                    sys.exit("The new database already contains tracks. Use an empty database or pass --force.")
            users = self.users(old, new)
            artists = self.artists(old, new)
            albums = self.albums(old, new)
            tracks = self.tracks(albums, new)
            self.links(old, new, artists, tracks)
            self.covers(new)
            self.favourites(old, new, users, tracks)
            if self.args.dry_run:
                new.rollback()
                print("\nDRY RUN: nothing was written.")
            else:
                new.commit()
        except BaseException:
            new.rollback()
            self.rollback_files()
            print("\nMigration failed; the new database was rolled back and copied files removed.", file=sys.stderr)
            raise
        finally:
            old.close()
            new.close()
        print("\nSummary: " + (", ".join(f"{v} {k}" for k, v in self.stats.items()) or "nothing migrated"))
        print(f"{len(self.warnings)} warning(s).")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--legacy-db", required=True, help="schema name of the old database")
    p.add_argument("--new-db", default="playme", help="schema name of the new database (default: playme)")
    p.add_argument("--media-dir", default="./data/media", help="PLAYME_MEDIA_DIR of the new application")
    p.add_argument("--host", default="localhost")
    p.add_argument("--port", type=int, default=3306)
    p.add_argument("--user", default="root")
    p.add_argument("--password", default="")
    p.add_argument("--dry-run", action="store_true", help="read and validate everything, write nothing to the database or disk")
    p.add_argument("--force", action="store_true", help="allow importing into a database that already has tracks")
    Migration(p.parse_args()).run()


if __name__ == "__main__":
    main()
