package com.jsp.playme.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.jsp.playme.domain.Album;
import com.jsp.playme.domain.Artist;
import com.jsp.playme.domain.Track;
import com.jsp.playme.dto.CatalogDtos.AlbumDto;
import com.jsp.playme.dto.CatalogDtos.AlbumRef;
import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.ArtistRef;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.repository.ArtistFollowRepository;
import com.jsp.playme.repository.FavoriteRepository;

/** Entity to DTO conversion. Must be called inside a transaction (touches lazy associations). */
@Component
public class CatalogMapper {

    private static final String API = "/api/v1";

    private final FavoriteRepository favorites;
    private final ArtistFollowRepository follows;

    public CatalogMapper(FavoriteRepository favorites, ArtistFollowRepository follows) {
        this.favorites = favorites;
        this.follows = follows;
    }

    // ---- URLs -----------------------------------------------------------------

    /** File stem used as a cache-busting version: media files are immutable per name. */
    static String version(String path) {
        int slash = path.lastIndexOf('/');
        String name = slash >= 0 ? path.substring(slash + 1) : path;
        int dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(0, dot) : name;
    }

    public String trackCoverUrl(Track t) {
        if (t.getCoverPath() != null) {
            return API + "/tracks/" + t.getId() + "/cover?v=" + version(t.getCoverPath());
        }
        Album album = t.getAlbum();
        if (album != null && album.getCoverPath() != null) {
            return albumCoverUrl(album);
        }
        return null;
    }

    public String albumCoverUrl(Album a) {
        return a.getCoverPath() == null ? null : API + "/albums/" + a.getId() + "/cover?v=" + version(a.getCoverPath());
    }

    public String artistImageUrl(Artist a) {
        return a.getImagePath() == null ? null : API + "/artists/" + a.getId() + "/image?v=" + version(a.getImagePath());
    }

    // ---- Tracks ---------------------------------------------------------------

    public TrackDto track(Track t, Set<Long> likedIds) {
        Album album = t.getAlbum();
        List<ArtistRef> artists = t.getArtists().stream()
                .map(a -> new ArtistRef(a.getId(), a.getName()))
                .toList();
        return new TrackDto(t.getId(), t.getTitle(), t.getDurationSeconds(), t.getGenre(), t.getLanguage(),
                t.getPlayCount(), t.getLikeCount(), likedIds.contains(t.getId()), trackCoverUrl(t),
                API + "/tracks/" + t.getId() + "/audio",
                album == null ? null : new AlbumRef(album.getId(), album.getName()), artists, t.getCreatedAt());
    }

    public List<TrackDto> tracks(Collection<Track> tracks, Long userId) {
        Set<Long> liked = likedIds(tracks, userId);
        List<TrackDto> out = new ArrayList<>(tracks.size());
        for (Track t : tracks) {
            out.add(track(t, liked));
        }
        return out;
    }

    public TrackDto track(Track t, Long userId) {
        return track(t, likedIds(List.of(t), userId));
    }

    private Set<Long> likedIds(Collection<Track> tracks, Long userId) {
        if (userId == null || tracks.isEmpty()) {
            return Set.of();
        }
        List<Long> ids = tracks.stream().map(Track::getId).toList();
        return new HashSet<>(favorites.findLikedTrackIds(userId, ids));
    }

    // ---- Artists --------------------------------------------------------------

    /** List form: no counts, tracks or albums. */
    public ArtistDto artist(Artist a) {
        return new ArtistDto(a.getId(), a.getName(), a.getBio(), artistImageUrl(a), null, null, null, null, null);
    }

    public List<ArtistDto> artists(Collection<Artist> artists) {
        return artists.stream().map(this::artist).toList();
    }

    public ArtistDto artistDetail(Artist a, long followers, long trackCount, boolean following,
            List<TrackDto> popular, List<AlbumDto> albums) {
        return new ArtistDto(a.getId(), a.getName(), a.getBio(), artistImageUrl(a), followers, trackCount,
                following, popular, albums);
    }

    public Set<Long> followedIds(Collection<Artist> artists, Long userId) {
        if (userId == null || artists.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(follows.findFollowedArtistIds(userId, artists.stream().map(Artist::getId).toList()));
    }

    // ---- Albums ---------------------------------------------------------------

    /** {@code tracks} is null for list views. */
    public AlbumDto album(Album al, List<TrackDto> tracks) {
        Map<Long, ArtistRef> artists = new LinkedHashMap<>();
        int duration = 0;
        List<Track> albumTracks = al.getTracks();
        for (Track t : albumTracks) {
            duration += t.getDurationSeconds();
            for (Artist a : t.getArtists()) {
                artists.putIfAbsent(a.getId(), new ArtistRef(a.getId(), a.getName()));
            }
        }
        return new AlbumDto(al.getId(), al.getName(), al.getReleaseDate(), al.getLanguage(), albumCoverUrl(al),
                new ArrayList<>(artists.values()), albumTracks.size(), duration, tracks);
    }

    public List<AlbumDto> albums(Collection<Album> albums) {
        return albums.stream().map(a -> album(a, null)).toList();
    }
}
