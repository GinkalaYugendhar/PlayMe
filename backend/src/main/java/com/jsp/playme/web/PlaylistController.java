package com.jsp.playme.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.jsp.playme.dto.PlaylistDtos.AddTrackRequest;
import com.jsp.playme.dto.PlaylistDtos.PlaylistDto;
import com.jsp.playme.dto.PlaylistDtos.PlaylistRequest;
import com.jsp.playme.security.AuthUser;
import com.jsp.playme.service.PlaylistService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/playlists")
public class PlaylistController {

    private final PlaylistService playlists;

    public PlaylistController(PlaylistService playlists) {
        this.playlists = playlists;
    }

    @GetMapping
    public List<PlaylistDto> mine(@AuthenticationPrincipal AuthUser user) {
        return playlists.mine(user.id());
    }

    @PostMapping
    public ResponseEntity<PlaylistDto> create(@AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody PlaylistRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(playlists.create(user.id(), request));
    }

    /** Public endpoint: shared playlists open for anyone with the link; private ones only for the owner. */
    @GetMapping("/{id}")
    public PlaylistDto get(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        return playlists.get(id, CatalogController.idOf(user));
    }

    @PutMapping("/{id}")
    public PlaylistDto update(@AuthenticationPrincipal AuthUser user, @PathVariable Long id,
            @Valid @RequestBody PlaylistRequest request) {
        return playlists.update(user.id(), id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        playlists.delete(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/tracks")
    public PlaylistDto addTrack(@AuthenticationPrincipal AuthUser user, @PathVariable Long id,
            @Valid @RequestBody AddTrackRequest request) {
        return playlists.addTrack(user.id(), id, request.trackId());
    }

    @DeleteMapping("/{id}/tracks/{trackId}")
    public PlaylistDto removeTrack(@AuthenticationPrincipal AuthUser user, @PathVariable Long id,
            @PathVariable Long trackId) {
        return playlists.removeTrack(user.id(), id, trackId);
    }
}
