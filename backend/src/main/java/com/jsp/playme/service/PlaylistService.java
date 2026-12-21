package com.jsp.playme.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.domain.Playlist;
import com.jsp.playme.domain.PlaylistTrack;
import com.jsp.playme.domain.Track;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.dto.PlaylistDtos.PlaylistDto;
import com.jsp.playme.dto.PlaylistDtos.PlaylistRequest;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.PlaylistRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.repository.UserRepository;

@Service
@Transactional
public class PlaylistService {

    private static final int MAX_PLAYLISTS_PER_USER = 200;
    private static final int MAX_TRACKS_PER_PLAYLIST = 5000;

    private final PlaylistRepository playlists;
    private final TrackRepository tracks;
    private final UserRepository users;
    private final CatalogMapper mapper;

    public PlaylistService(PlaylistRepository playlists, TrackRepository tracks, UserRepository users,
            CatalogMapper mapper) {
        this.playlists = playlists;
        this.tracks = tracks;
        this.users = users;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<PlaylistDto> mine(Long userId) {
        return playlists.findByOwnerIdOrderByUpdatedAtDesc(userId).stream()
                .map(p -> toDto(p, userId, false))
                .toList();
    }

    public PlaylistDto create(Long userId, PlaylistRequest request) {
        if (playlists.countByOwnerId(userId) >= MAX_PLAYLISTS_PER_USER) {
            throw ApiException.badRequest("playlist_limit", "You have reached the limit of "
                    + MAX_PLAYLISTS_PER_USER + " playlists.");
        }
        Playlist playlist = new Playlist();
        playlist.setOwner(users.getReferenceById(userId));
        apply(playlist, request);
        playlists.save(playlist);
        return toDto(playlist, userId, true);
    }

    /** Visible to its owner, or to anyone (even signed out) when shared. Otherwise it appears not to exist. */
    @Transactional(readOnly = true)
    public PlaylistDto get(Long id, Long viewerId) {
        Playlist playlist = playlists.findById(id).orElseThrow(() -> ApiException.notFound("Playlist not found."));
        boolean owner = viewerId != null && playlist.getOwner().getId().equals(viewerId);
        if (!owner && !playlist.isShared()) {
            throw ApiException.notFound("Playlist not found.");
        }
        return toDto(playlist, viewerId, true);
    }

    public PlaylistDto update(Long userId, Long id, PlaylistRequest request) {
        Playlist playlist = owned(userId, id);
        apply(playlist, request);
        playlist.setUpdatedAt(Instant.now());
        return toDto(playlist, userId, true);
    }

    public void delete(Long userId, Long id) {
        playlists.delete(owned(userId, id));
    }

    public PlaylistDto addTrack(Long userId, Long playlistId, Long trackId) {
        Playlist playlist = owned(userId, playlistId);
        Track track = tracks.findById(trackId).orElseThrow(() -> ApiException.notFound("Track not found."));
        if (playlist.getItems().size() >= MAX_TRACKS_PER_PLAYLIST) {
            throw ApiException.badRequest("playlist_full", "This playlist is full.");
        }
        boolean present = playlist.getItems().stream().anyMatch(i -> i.getTrack().getId().equals(trackId));
        if (present) {
            throw ApiException.conflict("already_in_playlist", "This track is already in the playlist.");
        }
        PlaylistTrack item = new PlaylistTrack();
        item.setPlaylist(playlist);
        item.setTrack(track);
        item.setPosition(playlist.getItems().size());
        playlist.getItems().add(item);
        playlist.setUpdatedAt(Instant.now());
        return toDto(playlist, userId, true);
    }

    public PlaylistDto removeTrack(Long userId, Long playlistId, Long trackId) {
        Playlist playlist = owned(userId, playlistId);
        playlist.getItems().removeIf(i -> i.getTrack().getId().equals(trackId));
        int position = 0;
        for (PlaylistTrack item : playlist.getItems()) {
            item.setPosition(position++);
        }
        playlist.setUpdatedAt(Instant.now());
        return toDto(playlist, userId, true);
    }

    // ---- helpers --------------------------------------------------------------

    private Playlist owned(Long userId, Long id) {
        Playlist playlist = playlists.findById(id).orElseThrow(() -> ApiException.notFound("Playlist not found."));
        if (!playlist.getOwner().getId().equals(userId)) {
            // Do not reveal that someone else's playlist exists.
            throw ApiException.notFound("Playlist not found.");
        }
        return playlist;
    }

    private void apply(Playlist playlist, PlaylistRequest request) {
        playlist.setName(request.name().trim());
        playlist.setDescription(Normalizer.blankToNull(request.description()));
        playlist.setShared(request.shared());
    }

    private PlaylistDto toDto(Playlist p, Long viewerId, boolean withTracks) {
        List<Track> items = new ArrayList<>(p.getItems().size());
        int duration = 0;
        for (PlaylistTrack item : p.getItems()) {
            items.add(item.getTrack());
            duration += item.getTrack().getDurationSeconds();
        }
        String cover = null;
        for (Track t : items) {
            cover = mapper.trackCoverUrl(t);
            if (cover != null) {
                break;
            }
        }
        List<TrackDto> trackDtos = withTracks ? mapper.tracks(items, viewerId) : null;
        boolean mine = viewerId != null && p.getOwner().getId().equals(viewerId);
        return new PlaylistDto(p.getId(), p.getName(), p.getDescription(), p.isShared(), p.getOwner().getId(),
                p.getOwner().getName(), mine, items.size(), duration, cover, trackDtos, p.getCreatedAt(),
                p.getUpdatedAt());
    }
}
