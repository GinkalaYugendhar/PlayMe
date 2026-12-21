package com.jsp.playme.dto;

import java.time.LocalDate;
import java.util.Set;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record ArtistRequest(
            @NotBlank @Size(max = 190) String name,
            @Size(max = 2000) String bio) {
    }

    public record AlbumRequest(
            @NotBlank @Size(max = 200) String name,
            @NotNull LocalDate releaseDate,
            @NotBlank @Size(max = 40) String language) {
    }

    public record TrackRequest(
            @NotBlank @Size(max = 200) String title,
            @NotNull @Positive @Max(86400) Integer durationSeconds,
            @Size(max = 60) String genre,
            @NotBlank @Size(max = 40) String language,
            Long albumId,
            @NotEmpty Set<Long> artistIds) {
    }

    public record Stats(long users, long tracks, long artists, long albums, long playlists, long plays) {
    }
}
