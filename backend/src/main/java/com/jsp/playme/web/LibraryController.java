package com.jsp.playme.web;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.dto.PageResponse;
import com.jsp.playme.security.AuthUser;
import com.jsp.playme.service.LibraryService;

/** The signed-in user's liked tracks, followed artists and listening history. */
@RestController
@RequestMapping("/api/v1/me")
public class LibraryController {

    private final LibraryService library;

    public LibraryController(LibraryService library) {
        this.library = library;
    }

    @GetMapping("/favorites")
    public PageResponse<TrackDto> favorites(@AuthenticationPrincipal AuthUser user,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        return library.favorites(user.id(), page, size);
    }

    @PutMapping("/favorites/{trackId}")
    public ResponseEntity<Void> like(@AuthenticationPrincipal AuthUser user, @PathVariable Long trackId) {
        library.like(user.id(), trackId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/favorites/{trackId}")
    public ResponseEntity<Void> unlike(@AuthenticationPrincipal AuthUser user, @PathVariable Long trackId) {
        library.unlike(user.id(), trackId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/following")
    public List<ArtistDto> following(@AuthenticationPrincipal AuthUser user) {
        return library.following(user.id());
    }

    @PutMapping("/following/{artistId}")
    public ResponseEntity<Void> follow(@AuthenticationPrincipal AuthUser user, @PathVariable Long artistId) {
        library.follow(user.id(), artistId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/following/{artistId}")
    public ResponseEntity<Void> unfollow(@AuthenticationPrincipal AuthUser user, @PathVariable Long artistId) {
        library.unfollow(user.id(), artistId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/recent")
    public List<TrackDto> recent(@AuthenticationPrincipal AuthUser user,
            @RequestParam(defaultValue = "20") int limit) {
        return library.recent(user.id(), limit);
    }
}
