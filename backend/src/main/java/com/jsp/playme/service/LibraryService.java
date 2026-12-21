package com.jsp.playme.service;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.domain.Artist;
import com.jsp.playme.domain.ArtistFollow;
import com.jsp.playme.domain.Favorite;
import com.jsp.playme.domain.PlayHistory;
import com.jsp.playme.domain.Track;
import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.dto.PageResponse;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.ArtistFollowRepository;
import com.jsp.playme.repository.ArtistRepository;
import com.jsp.playme.repository.FavoriteRepository;
import com.jsp.playme.repository.PlayHistoryRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.repository.UserRepository;

/** A signed-in user's personal library: liked tracks, followed artists and listening history. */
@Service
@Transactional
public class LibraryService {

    private final FavoriteRepository favorites;
    private final ArtistFollowRepository follows;
    private final PlayHistoryRepository history;
    private final TrackRepository tracks;
    private final ArtistRepository artists;
    private final UserRepository users;
    private final CatalogMapper mapper;

    public LibraryService(FavoriteRepository favorites, ArtistFollowRepository follows,
            PlayHistoryRepository history, TrackRepository tracks, ArtistRepository artists, UserRepository users,
            CatalogMapper mapper) {
        this.favorites = favorites;
        this.follows = follows;
        this.history = history;
        this.tracks = tracks;
        this.artists = artists;
        this.users = users;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public PageResponse<TrackDto> favorites(Long userId, int page, int size) {
        Page<Favorite> result = favorites.findByUser(userId,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100)));
        List<Track> liked = result.getContent().stream().map(Favorite::getTrack).toList();
        return PageResponse.of(result, mapper.tracks(liked, userId));
    }

    /** Idempotent: liking an already liked track does nothing. */
    public void like(Long userId, Long trackId) {
        Track track = tracks.findById(trackId).orElseThrow(() -> ApiException.notFound("Track not found."));
        if (favorites.existsByUserIdAndTrackId(userId, trackId)) {
            return;
        }
        Favorite favorite = new Favorite();
        favorite.setUser(users.getReferenceById(userId));
        favorite.setTrack(track);
        favorites.save(favorite);
        tracks.incrementLikes(trackId);
    }

    /** Idempotent: unliking a track that isn't liked does nothing. */
    public void unlike(Long userId, Long trackId) {
        favorites.findByUserIdAndTrackId(userId, trackId).ifPresent(f -> {
            favorites.delete(f);
            tracks.decrementLikes(trackId);
        });
    }

    @Transactional(readOnly = true)
    public List<ArtistDto> following(Long userId) {
        return follows.findByUser(userId).stream()
                .map(f -> mapper.artist(f.getArtist()))
                .toList();
    }

    public void follow(Long userId, Long artistId) {
        Artist artist = artists.findById(artistId).orElseThrow(() -> ApiException.notFound("Artist not found."));
        if (follows.existsByUserIdAndArtistId(userId, artistId)) {
            return;
        }
        ArtistFollow follow = new ArtistFollow();
        follow.setUser(users.getReferenceById(userId));
        follow.setArtist(artist);
        follows.save(follow);
    }

    public void unfollow(Long userId, Long artistId) {
        follows.findByUserIdAndArtistId(userId, artistId).ifPresent(follows::delete);
    }

    @Transactional(readOnly = true)
    public List<TrackDto> recent(Long userId, int limit) {
        List<Track> recentTracks = history.findRecent(userId, PageRequest.of(0, Math.min(Math.max(1, limit), 50)))
                .stream().map(PlayHistory::getTrack).toList();
        return mapper.tracks(recentTracks, userId);
    }
}
