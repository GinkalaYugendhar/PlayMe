package com.jsp.playme.web;

import java.time.Duration;
import java.util.Locale;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.jsp.playme.domain.Track;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.AlbumRepository;
import com.jsp.playme.repository.ArtistRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.storage.StorageService;

/**
 * Streams media from storage. Spring answers HTTP {@code Range} requests for {@code Resource} bodies with
 * {@code 206 Partial Content}, which is what lets the browser seek inside a track without downloading it all.
 * Media URLs are public (an {@code <audio>} element cannot send an Authorization header).
 */
@RestController
@RequestMapping("/api/v1")
public class MediaController {

    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ofDays(30)).cachePublic();

    private final TrackRepository tracks;
    private final AlbumRepository albums;
    private final ArtistRepository artists;
    private final StorageService storage;

    public MediaController(TrackRepository tracks, AlbumRepository albums, ArtistRepository artists,
            StorageService storage) {
        this.tracks = tracks;
        this.albums = albums;
        this.artists = artists;
        this.storage = storage;
    }

    @GetMapping("/tracks/{id}/audio")
    public ResponseEntity<Resource> audio(@PathVariable Long id) {
        Track track = tracks.findById(id).orElseThrow(() -> ApiException.notFound("Track not found."));
        return respond(storage.load(track.getAudioPath()), MediaType.parseMediaType(track.getAudioContentType()));
    }

    @GetMapping("/tracks/{id}/cover")
    public ResponseEntity<Resource> trackCover(@PathVariable Long id) {
        String path = tracks.findById(id).map(Track::getCoverPath)
                .orElseThrow(() -> ApiException.notFound("Cover not found."));
        return image(path);
    }

    @GetMapping("/albums/{id}/cover")
    public ResponseEntity<Resource> albumCover(@PathVariable Long id) {
        String path = albums.findById(id).map(a -> a.getCoverPath())
                .orElseThrow(() -> ApiException.notFound("Cover not found."));
        return image(path);
    }

    @GetMapping("/artists/{id}/image")
    public ResponseEntity<Resource> artistImage(@PathVariable Long id) {
        String path = artists.findById(id).map(a -> a.getImagePath())
                .orElseThrow(() -> ApiException.notFound("Image not found."));
        return image(path);
    }

    private ResponseEntity<Resource> image(String path) {
        if (path == null) {
            throw ApiException.notFound("Image not found.");
        }
        return respond(storage.load(path), imageType(path));
    }

    private ResponseEntity<Resource> respond(Resource resource, MediaType type) {
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CACHE)
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .body(resource);
    }

    private static MediaType imageType(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (p.endsWith(".gif")) {
            return MediaType.IMAGE_GIF;
        }
        if (p.endsWith(".webp")) {
            return MediaType.parseMediaType("image/webp");
        }
        return MediaType.IMAGE_JPEG;
    }
}
