package com.jsp.playme.bootstrap;

import java.time.LocalDate;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.config.PlaymeProperties;
import com.jsp.playme.domain.Album;
import com.jsp.playme.domain.Artist;
import com.jsp.playme.domain.Track;
import com.jsp.playme.repository.AlbumRepository;
import com.jsp.playme.repository.ArtistRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.storage.MediaKind;
import com.jsp.playme.storage.StorageService;
import com.jsp.playme.storage.StoredFile;

/**
 * Loads a small, fully original demo catalogue when {@code playme.seed-demo=true} and the catalogue is
 * empty. All names are fictional; audio and artwork are generated on the fly by {@link DemoMedia}.
 */
@Component
@Order(2)
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final int TRACK_SECONDS = 18;
    private static final int[] MINOR = { 0, 3, 7, 10, 12, 15 };
    private static final int[] MAJOR = { 0, 4, 7, 11, 12, 16 };
    private static final int[] DORIAN = { 0, 2, 3, 7, 9, 12 };

    private final PlaymeProperties props;
    private final ArtistRepository artists;
    private final AlbumRepository albums;
    private final TrackRepository tracks;
    private final StorageService storage;

    public DemoDataSeeder(PlaymeProperties props, ArtistRepository artists, AlbumRepository albums,
            TrackRepository tracks, StorageService storage) {
        this.props = props;
        this.artists = artists;
        this.albums = albums;
        this.tracks = tracks;
        this.storage = storage;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!props.seedDemo() || tracks.count() > 0) {
            return;
        }
        try {
            seed();
            log.info("Demo catalogue loaded. Disable with playme.seed-demo=false.");
        } catch (RuntimeException e) {
            log.error("Could not load demo catalogue", e);
        }
    }

    private void seed() {
        Artist aurora = artist("Aurora Vale", "Dream-pop duo writing late-night songs for long train rides.", 210, 280, 1);
        Artist neon = artist("Neon Harbor", "Slow-burn electronic music from a port city that never fully sleeps.", 190, 260, 2);
        Artist kite = artist("Kite & Compass", "Acoustic trio with a weakness for open roads and open tunings.", 35, 10, 3);
        Artist vennela = artist("Vennela Collective", "Telugu ensemble blending folk melodies with warm modern production.", 150, 200, 4);
        Artist raag = artist("Raag Lantern", "Hindi indie project turning evening ragas into small, bright songs.", 20, 330, 5);

        Album nightTrains = album("Night Trains", LocalDate.of(2025, 3, 14), "English", 215, 285, 1);
        track("Platform Nine", nightTrains, List.of(aurora), "Dream pop", "English", 220.0, MINOR, 84, 11, 2412);
        track("Window Seat", nightTrains, List.of(aurora, neon), "Dream pop", "English", 246.9, MINOR, 96, 12, 3880);
        track("Last Carriage", nightTrains, List.of(aurora), "Dream pop", "English", 196.0, DORIAN, 72, 13, 1675);

        Album harborLights = album("Harbor Lights", LocalDate.of(2025, 9, 5), "English", 185, 255, 2);
        track("Cargo Hours", harborLights, List.of(neon), "Electronic", "English", 164.8, MINOR, 108, 21, 2950);
        track("Tidewater", harborLights, List.of(neon), "Electronic", "English", 185.0, DORIAN, 90, 22, 2104);
        track("Signal Fires", harborLights, List.of(neon), "Electronic", "English", 207.7, MAJOR, 120, 23, 1432);

        Album vennelaRathri = album("Vennela Rathri", LocalDate.of(2026, 1, 23), "Telugu", 150, 210, 3);
        track("Vennela", vennelaRathri, List.of(vennela), "Folk", "Telugu", 233.1, MAJOR, 78, 31, 4312);
        track("Godavari Breeze", vennelaRathri, List.of(vennela), "Folk", "Telugu", 261.6, DORIAN, 88, 32, 2760);

        Album chaiAtDusk = album("Chai at Dusk", LocalDate.of(2026, 4, 10), "Hindi", 25, 340, 4);
        track("Shaam Ki Dhun", chaiAtDusk, List.of(raag), "Indie", "Hindi", 220.0, DORIAN, 100, 41, 3321);
        track("Lantern Walk", chaiAtDusk, List.of(raag, kite), "Indie", "Hindi", 293.7, MAJOR, 92, 42, 1890);

        track("Open Road Song", null, List.of(kite), "Acoustic", "English", 174.6, MAJOR, 110, 51, 960);
    }

    private Artist artist(String name, String bio, int hueA, int hueB, int variant) {
        StoredFile image = storage.store(DemoMedia.cover(480, hueA, hueB, variant), MediaKind.IMAGE);
        Artist artist = new Artist();
        artist.setName(name);
        artist.setBio(bio);
        artist.setImagePath(image.path());
        return artists.save(artist);
    }

    private Album album(String name, LocalDate released, String language, int hueA, int hueB, int variant) {
        StoredFile cover = storage.store(DemoMedia.cover(600, hueA, hueB, variant), MediaKind.IMAGE);
        Album album = new Album();
        album.setName(name);
        album.setReleaseDate(released);
        album.setLanguage(language);
        album.setCoverPath(cover.path());
        return albums.save(album);
    }

    private void track(String title, Album album, List<Artist> trackArtists, String genre, String language,
            double rootHz, int[] scale, int bpm, long seed, long plays) {
        StoredFile audio = storage.store(DemoMedia.wav(seed, rootHz, scale, bpm, TRACK_SECONDS), MediaKind.AUDIO);
        Track track = new Track();
        track.setTitle(title);
        track.setAlbum(album);
        track.getArtists().addAll(trackArtists);
        track.setGenre(genre);
        track.setLanguage(language);
        track.setDurationSeconds(TRACK_SECONDS);
        track.setAudioPath(audio.path());
        track.setAudioContentType(audio.contentType());
        track.setAudioSize(audio.size());
        track.setPlayCount(plays);
        if (album == null) {
            StoredFile cover = storage.store(DemoMedia.cover(600, 40, 15, (int) seed), MediaKind.IMAGE);
            track.setCoverPath(cover.path());
        }
        tracks.save(track);
    }
}
