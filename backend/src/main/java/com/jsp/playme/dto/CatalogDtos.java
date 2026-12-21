package com.jsp.playme.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class CatalogDtos {

    private CatalogDtos() {
    }

    public record ArtistRef(Long id, String name) {
    }

    public record AlbumRef(Long id, String name) {
    }

    public record TrackDto(Long id, String title, int durationSeconds, String genre, String language, long plays,
            long likes, boolean liked, String coverUrl, String audioUrl, AlbumRef album, List<ArtistRef> artists,
            Instant createdAt) {
    }

    /** {@code followers}, {@code trackCount}, {@code following}, tracks and albums are only filled in detail views. */
    public record ArtistDto(Long id, String name, String bio, String imageUrl, Long followers, Long trackCount,
            Boolean following, List<TrackDto> popularTracks, List<AlbumDto> albums) {
    }

    /** {@code tracks} is only filled in the detail view. */
    public record AlbumDto(Long id, String name, LocalDate releaseDate, String language, String coverUrl,
            List<ArtistRef> artists, int trackCount, int durationSeconds, List<TrackDto> tracks) {
    }

    public record SearchResult(List<TrackDto> tracks, List<ArtistDto> artists, List<AlbumDto> albums) {
    }

    public record Facets(List<String> languages, List<String> genres) {
    }

    public record HomeFeed(List<TrackDto> recent, List<TrackDto> popular, List<TrackDto> newest,
            List<ArtistDto> artists, List<AlbumDto> albums) {
    }
}
