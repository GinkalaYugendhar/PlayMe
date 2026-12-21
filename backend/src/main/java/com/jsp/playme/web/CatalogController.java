package com.jsp.playme.web;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.jsp.playme.dto.CatalogDtos.AlbumDto;
import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.Facets;
import com.jsp.playme.dto.CatalogDtos.HomeFeed;
import com.jsp.playme.dto.CatalogDtos.SearchResult;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.dto.PageResponse;
import com.jsp.playme.security.AuthUser;
import com.jsp.playme.service.CatalogService;

/** Public catalog. A signed-in caller additionally gets personal flags such as {@code liked}. */
@RestController
@RequestMapping("/api/v1")
public class CatalogController {

    private final CatalogService catalog;

    public CatalogController(CatalogService catalog) {
        this.catalog = catalog;
    }

    static Long idOf(AuthUser user) {
        return user == null ? null : user.id();
    }

    @GetMapping("/home")
    public HomeFeed home(@RequestParam(required = false) String language, @AuthenticationPrincipal AuthUser user) {
        return catalog.home(language, idOf(user));
    }

    @GetMapping("/catalog/facets")
    public Facets facets() {
        return catalog.facets();
    }

    @GetMapping("/search")
    public SearchResult search(@RequestParam(defaultValue = "") String q, @AuthenticationPrincipal AuthUser user) {
        return catalog.search(q, idOf(user));
    }

    @GetMapping("/tracks")
    public PageResponse<TrackDto> tracks(@RequestParam(required = false) String q,
            @RequestParam(required = false) String language, @RequestParam(required = false) String genre,
            @RequestParam(defaultValue = "newest") String sort, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size, @AuthenticationPrincipal AuthUser user) {
        return catalog.tracks(q, language, genre, sort, page, size, idOf(user));
    }

    @GetMapping("/tracks/{id}")
    public TrackDto track(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        return catalog.track(id, idOf(user));
    }

    /** Called by the player after a meaningful amount of listening. Works signed in or out. */
    @PostMapping("/tracks/{id}/play")
    public ResponseEntity<Void> play(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        catalog.recordPlay(id, idOf(user));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/artists")
    public PageResponse<ArtistDto> artists(@RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        return catalog.artists(q, page, size);
    }

    @GetMapping("/artists/{id}")
    public ArtistDto artist(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        return catalog.artist(id, idOf(user));
    }

    @GetMapping("/artists/{id}/tracks")
    public PageResponse<TrackDto> artistTracks(@PathVariable Long id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size, @AuthenticationPrincipal AuthUser user) {
        return catalog.artistTracks(id, page, size, idOf(user));
    }

    @GetMapping("/albums")
    public PageResponse<AlbumDto> albums(@RequestParam(required = false) String q,
            @RequestParam(required = false) String language, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size) {
        return catalog.albums(q, language, page, size);
    }

    @GetMapping("/albums/{id}")
    public AlbumDto album(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        return catalog.album(id, idOf(user));
    }
}
