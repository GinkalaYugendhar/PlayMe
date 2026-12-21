package com.jsp.playme.web;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.jsp.playme.dto.AdminDtos.AlbumRequest;
import com.jsp.playme.dto.AdminDtos.ArtistRequest;
import com.jsp.playme.dto.AdminDtos.Stats;
import com.jsp.playme.dto.AdminDtos.TrackRequest;
import com.jsp.playme.dto.CatalogDtos.AlbumDto;
import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.dto.PageResponse;
import com.jsp.playme.dto.UserDtos.SetEnabledRequest;
import com.jsp.playme.dto.UserDtos.UserDto;
import com.jsp.playme.security.AuthUser;
import com.jsp.playme.service.AdminCatalogService;
import com.jsp.playme.service.AdminService;

import jakarta.validation.Valid;

/**
 * Administrator endpoints (ROLE_ADMIN is enforced in SecurityConfig). Uploads are multipart: a JSON part
 * named {@code data} plus the file parts, e.g. {@code audio} and {@code cover}.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final AdminCatalogService catalog;
    private final AdminService admin;

    public AdminController(AdminCatalogService catalog, AdminService admin) {
        this.catalog = catalog;
        this.admin = admin;
    }

    // ---- Dashboard & users ------------------------------------------------------

    @GetMapping("/stats")
    public Stats stats() {
        return admin.stats();
    }

    @GetMapping("/users")
    public PageResponse<UserDto> users(@RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return admin.users(q, page, size);
    }

    @PatchMapping("/users/{id}/enabled")
    public UserDto setEnabled(@AuthenticationPrincipal AuthUser actor, @PathVariable Long id,
            @RequestBody SetEnabledRequest request) {
        return admin.setEnabled(actor, id, request.enabled());
    }

    // ---- Artists ----------------------------------------------------------------

    @PostMapping(value = "/artists", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ArtistDto> createArtist(@Valid @RequestPart("data") ArtistRequest data,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalog.createArtist(data, image));
    }

    @PutMapping(value = "/artists/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ArtistDto updateArtist(@PathVariable Long id, @Valid @RequestPart("data") ArtistRequest data,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        return catalog.updateArtist(id, data, image);
    }

    @DeleteMapping("/artists/{id}")
    public ResponseEntity<Void> deleteArtist(@PathVariable Long id) {
        catalog.deleteArtist(id);
        return ResponseEntity.noContent().build();
    }

    // ---- Albums -----------------------------------------------------------------

    @PostMapping(value = "/albums", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AlbumDto> createAlbum(@Valid @RequestPart("data") AlbumRequest data,
            @RequestPart(value = "cover", required = false) MultipartFile cover) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalog.createAlbum(data, cover));
    }

    @PutMapping(value = "/albums/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public AlbumDto updateAlbum(@PathVariable Long id, @Valid @RequestPart("data") AlbumRequest data,
            @RequestPart(value = "cover", required = false) MultipartFile cover) {
        return catalog.updateAlbum(id, data, cover);
    }

    @DeleteMapping("/albums/{id}")
    public ResponseEntity<Void> deleteAlbum(@PathVariable Long id) {
        catalog.deleteAlbum(id);
        return ResponseEntity.noContent().build();
    }

    // ---- Tracks -----------------------------------------------------------------

    @PostMapping(value = "/tracks", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<TrackDto> createTrack(@Valid @RequestPart("data") TrackRequest data,
            @RequestPart("audio") MultipartFile audio,
            @RequestPart(value = "cover", required = false) MultipartFile cover) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalog.createTrack(data, audio, cover));
    }

    @PutMapping(value = "/tracks/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public TrackDto updateTrack(@PathVariable Long id, @Valid @RequestPart("data") TrackRequest data,
            @RequestPart(value = "audio", required = false) MultipartFile audio,
            @RequestPart(value = "cover", required = false) MultipartFile cover) {
        return catalog.updateTrack(id, data, audio, cover);
    }

    @DeleteMapping("/tracks/{id}")
    public ResponseEntity<Void> deleteTrack(@PathVariable Long id) {
        catalog.deleteTrack(id);
        return ResponseEntity.noContent().build();
    }
}
