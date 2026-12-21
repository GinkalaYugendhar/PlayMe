package com.jsp.playme.dto;

import java.time.Instant;
import java.util.List;

import com.jsp.playme.dto.CatalogDtos.TrackDto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class PlaylistDtos {

    private PlaylistDtos() {
    }

    public record PlaylistRequest(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 500) String description,
            boolean shared) {
    }

    public record AddTrackRequest(@NotNull Long trackId) {
    }

    /** {@code tracks} is only filled in the detail view. */
    public record PlaylistDto(Long id, String name, String description, boolean shared, Long ownerId,
            String ownerName, boolean mine, int trackCount, int durationSeconds, String coverUrl,
            List<TrackDto> tracks, Instant createdAt, Instant updatedAt) {
    }
}
