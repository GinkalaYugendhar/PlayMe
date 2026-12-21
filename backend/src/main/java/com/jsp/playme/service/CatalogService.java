package com.jsp.playme.service;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.domain.Album;
import com.jsp.playme.domain.Artist;
import com.jsp.playme.domain.PlayHistory;
import com.jsp.playme.domain.Track;
import com.jsp.playme.dto.CatalogDtos.AlbumDto;
import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.Facets;
import com.jsp.playme.dto.CatalogDtos.HomeFeed;
import com.jsp.playme.dto.CatalogDtos.SearchResult;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.dto.PageResponse;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.AlbumRepository;
import com.jsp.playme.repository.ArtistFollowRepository;
import com.jsp.playme.repository.ArtistRepository;
import com.jsp.playme.repository.PlayHistoryRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.repository.UserRepository;

/** Public, read-mostly catalog operations (tracks, artists, albums, search, home feed). */
@Service
@Transactional(readOnly = true)
public class CatalogService {

    private static final int MAX_PAGE_SIZE = 100;

    private final TrackRepository tracks;
    private final ArtistRepository artists;
    private final AlbumRepository albums;
    private final ArtistFollowRepository follows;
    private final PlayHistoryRepository history;
    private final UserRepository users;
    private final CatalogMapper mapper;

    public CatalogService(TrackRepository tracks, ArtistRepository artists, AlbumRepository albums,
            ArtistFollowRepository follows, PlayHistoryRepository history, UserRepository users,
            CatalogMapper mapper) {
        this.tracks = tracks;
        this.artists = artists;
        this.albums = albums;
        this.follows = follows;
        this.history = history;
        this.users = users;
        this.mapper = mapper;
    }

    // ---- Tracks ---------------------------------------------------------------

    public PageResponse<TrackDto> tracks(String q, String language, String genre, String sort, int page, int size,
            Long userId) {
        Pageable pageable = PageRequest.of(clampPage(page), clampSize(size), trackSort(sort));
        Page<Track> result = tracks.search(clean(q), clean(language), clean(genre), pageable);
        return PageResponse.of(result, mapper.tracks(result.getContent(), userId));
    }

    public TrackDto track(Long id, Long userId) {
        Track t = tracks.findById(id).orElseThrow(() -> ApiException.notFound("Track not found."));
        return mapper.track(t, userId);
    }

    @Transactional
    public void recordPlay(Long trackId, Long userId) {
        Track track = tracks.findById(trackId).orElseThrow(() -> ApiException.notFound("Track not found."));
        tracks.incrementPlays(trackId);
        if (userId != null) {
            PlayHistory entry = history.findByUserIdAndTrackId(userId, trackId).orElseGet(() -> {
                PlayHistory h = new PlayHistory();
                h.setUser(users.getReferenceById(userId));
                h.setTrack(track);
                h.setPlays(0);
                return h;
            });
            entry.setPlays(entry.getPlays() + 1);
            entry.setLastPlayedAt(Instant.now());
            history.save(entry);
        }
    }

    // ---- Artists --------------------------------------------------------------

    public PageResponse<ArtistDto> artists(String q, int page, int size) {
        Pageable pageable = PageRequest.of(clampPage(page), clampSize(size), Sort.by("name").ascending());
        Page<Artist> result = artists.findByNameContainingIgnoreCase(clean(q), pageable);
        return PageResponse.of(result, mapper.artists(result.getContent()));
    }

    public ArtistDto artist(Long id, Long userId) {
        Artist artist = artists.findById(id).orElseThrow(() -> ApiException.notFound("Artist not found."));
        Page<Track> popular = tracks.findByArtistId(id, PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "playCount")));
        List<AlbumDto> artistAlbums = mapper.albums(albums.findByArtistId(id));
        boolean following = userId != null && follows.existsByUserIdAndArtistId(userId, id);
        return mapper.artistDetail(artist, follows.countByArtistId(id), tracks.countByArtistId(id), following,
                mapper.tracks(popular.getContent(), userId), artistAlbums);
    }

    public PageResponse<TrackDto> artistTracks(Long id, int page, int size, Long userId) {
        if (!artists.existsById(id)) {
            throw ApiException.notFound("Artist not found.");
        }
        Pageable pageable = PageRequest.of(clampPage(page), clampSize(size), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Track> result = tracks.findByArtistId(id, pageable);
        return PageResponse.of(result, mapper.tracks(result.getContent(), userId));
    }

    // ---- Albums ---------------------------------------------------------------

    public PageResponse<AlbumDto> albums(String q, String language, int page, int size) {
        Pageable pageable = PageRequest.of(clampPage(page), clampSize(size), Sort.by(Sort.Direction.DESC, "releaseDate"));
        Page<Album> result = clean(q).isEmpty()
                ? albums.findByLanguage(clean(language), pageable)
                : albums.findByNameContainingIgnoreCase(clean(q), pageable);
        return PageResponse.of(result, mapper.albums(result.getContent()));
    }

    public AlbumDto album(Long id, Long userId) {
        Album album = albums.findById(id).orElseThrow(() -> ApiException.notFound("Album not found."));
        List<TrackDto> albumTracks = mapper.tracks(tracks.findByAlbumIdOrderByCreatedAtAscIdAsc(id), userId);
        return mapper.album(album, albumTracks);
    }

    // ---- Search, facets, home ---------------------------------------------------

    public SearchResult search(String q, Long userId) {
        String query = clean(q);
        if (query.length() < 2) {
            return new SearchResult(List.of(), List.of(), List.of());
        }
        Page<Track> foundTracks = tracks.search(query, "", "",
                PageRequest.of(0, 12, Sort.by(Sort.Direction.DESC, "playCount")));
        Page<Artist> foundArtists = artists.findByNameContainingIgnoreCase(query,
                PageRequest.of(0, 8, Sort.by("name").ascending()));
        Page<Album> foundAlbums = albums.findByNameContainingIgnoreCase(query,
                PageRequest.of(0, 8, Sort.by(Sort.Direction.DESC, "releaseDate")));
        return new SearchResult(mapper.tracks(foundTracks.getContent(), userId),
                mapper.artists(foundArtists.getContent()), mapper.albums(foundAlbums.getContent()));
    }

    public Facets facets() {
        return new Facets(tracks.findLanguages(), tracks.findGenres());
    }

    public HomeFeed home(String language, Long userId) {
        String lang = clean(language);
        List<TrackDto> recent = List.of();
        if (userId != null) {
            List<Track> recentTracks = history.findRecent(userId, PageRequest.of(0, 10)).stream()
                    .map(PlayHistory::getTrack).toList();
            recent = mapper.tracks(recentTracks, userId);
        }
        List<Track> popular = tracks.search("", lang, "",
                PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "playCount").and(Sort.by(Sort.Direction.DESC, "id")))).getContent();
        List<Track> newest = tracks.search("", lang, "",
                PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")))).getContent();
        List<Artist> featured = artists.findAll(PageRequest.of(0, 12, Sort.by("name").ascending())).getContent();
        List<Album> latestAlbums = albums.findByLanguage(lang,
                PageRequest.of(0, 12, Sort.by(Sort.Direction.DESC, "releaseDate"))).getContent();
        return new HomeFeed(recent, mapper.tracks(popular, userId), mapper.tracks(newest, userId),
                mapper.artists(featured), mapper.albums(latestAlbums));
    }

    // ---- helpers --------------------------------------------------------------

    private static String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private static int clampPage(int page) {
        return Math.max(0, page);
    }

    private static int clampSize(int size) {
        return Math.min(Math.max(1, size), MAX_PAGE_SIZE);
    }

    private static Sort trackSort(String sort) {
        if ("popular".equals(sort)) {
            return Sort.by(Sort.Direction.DESC, "playCount").and(Sort.by(Sort.Direction.DESC, "id"));
        }
        if ("title".equals(sort)) {
            return Sort.by(Sort.Direction.ASC, "title");
        }
        return Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"));
    }
}
