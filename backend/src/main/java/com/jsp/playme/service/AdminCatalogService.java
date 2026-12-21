package com.jsp.playme.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import com.jsp.playme.domain.Album;
import com.jsp.playme.domain.Artist;
import com.jsp.playme.domain.Track;
import com.jsp.playme.dto.AdminDtos.AlbumRequest;
import com.jsp.playme.dto.AdminDtos.ArtistRequest;
import com.jsp.playme.dto.AdminDtos.TrackRequest;
import com.jsp.playme.dto.CatalogDtos.AlbumDto;
import com.jsp.playme.dto.CatalogDtos.ArtistDto;
import com.jsp.playme.dto.CatalogDtos.TrackDto;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.AlbumRepository;
import com.jsp.playme.repository.ArtistFollowRepository;
import com.jsp.playme.repository.ArtistRepository;
import com.jsp.playme.repository.FavoriteRepository;
import com.jsp.playme.repository.PlayHistoryRepository;
import com.jsp.playme.repository.PlaylistTrackRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.storage.MediaKind;
import com.jsp.playme.storage.StorageService;
import com.jsp.playme.storage.StoredFile;

/** Catalog management for administrators: artists, albums and tracks, including their media files. */
@Service
@Transactional
public class AdminCatalogService {

    private final ArtistRepository artists;
    private final AlbumRepository albums;
    private final TrackRepository tracks;
    private final FavoriteRepository favorites;
    private final ArtistFollowRepository follows;
    private final PlayHistoryRepository history;
    private final PlaylistTrackRepository playlistTracks;
    private final StorageService storage;
    private final CatalogMapper mapper;

    public AdminCatalogService(ArtistRepository artists, AlbumRepository albums, TrackRepository tracks,
            FavoriteRepository favorites, ArtistFollowRepository follows, PlayHistoryRepository history,
            PlaylistTrackRepository playlistTracks, StorageService storage, CatalogMapper mapper) {
        this.artists = artists;
        this.albums = albums;
        this.tracks = tracks;
        this.favorites = favorites;
        this.follows = follows;
        this.history = history;
        this.playlistTracks = playlistTracks;
        this.storage = storage;
        this.mapper = mapper;
    }

    // ---- Artists --------------------------------------------------------------

    public ArtistDto createArtist(ArtistRequest request, MultipartFile image) {
        String name = request.name().trim();
        if (artists.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("artist_exists", "An artist with this name already exists.");
        }
        StoredFile stored = hasFile(image) ? storage.store(image, MediaKind.IMAGE) : null;
        try {
            Artist artist = new Artist();
            artist.setName(name);
            artist.setBio(Normalizer.blankToNull(request.bio()));
            artist.setImagePath(stored == null ? null : stored.path());
            return mapper.artist(artists.saveAndFlush(artist));
        } catch (RuntimeException e) {
            discard(stored);
            throw e;
        }
    }

    public ArtistDto updateArtist(Long id, ArtistRequest request, MultipartFile image) {
        Artist artist = artists.findById(id).orElseThrow(() -> ApiException.notFound("Artist not found."));
        String name = request.name().trim();
        if (!artist.getName().equalsIgnoreCase(name)) {
            artists.findByNameIgnoreCase(name).ifPresent(other -> {
                throw ApiException.conflict("artist_exists", "An artist with this name already exists.");
            });
        }
        artist.setName(name);
        artist.setBio(Normalizer.blankToNull(request.bio()));
        if (hasFile(image)) {
            StoredFile stored = storage.store(image, MediaKind.IMAGE);
            deleteAfterCommit(artist.getImagePath());
            artist.setImagePath(stored.path());
        }
        return mapper.artist(artist);
    }

    public void deleteArtist(Long id) {
        Artist artist = artists.findById(id).orElseThrow(() -> ApiException.notFound("Artist not found."));
        for (Track t : artist.getTracks()) {
            if (t.getArtists().size() == 1) {
                throw ApiException.conflict("artist_has_tracks",
                        "\"" + t.getTitle() + "\" has no other artist. Reassign or delete the artist's tracks first.");
            }
        }
        for (Track t : new ArrayList<>(artist.getTracks())) {
            t.getArtists().remove(artist);
        }
        follows.deleteByArtistId(id);
        artists.delete(artist);
        deleteAfterCommit(artist.getImagePath());
    }

    // ---- Albums ---------------------------------------------------------------

    public AlbumDto createAlbum(AlbumRequest request, MultipartFile cover) {
        StoredFile stored = hasFile(cover) ? storage.store(cover, MediaKind.IMAGE) : null;
        try {
            Album album = new Album();
            apply(album, request);
            album.setCoverPath(stored == null ? null : stored.path());
            return mapper.album(albums.saveAndFlush(album), null);
        } catch (RuntimeException e) {
            discard(stored);
            throw e;
        }
    }

    public AlbumDto updateAlbum(Long id, AlbumRequest request, MultipartFile cover) {
        Album album = albums.findById(id).orElseThrow(() -> ApiException.notFound("Album not found."));
        apply(album, request);
        if (hasFile(cover)) {
            StoredFile stored = storage.store(cover, MediaKind.IMAGE);
            deleteAfterCommit(album.getCoverPath());
            album.setCoverPath(stored.path());
        }
        return mapper.album(album, null);
    }

    /** Tracks on a deleted album are kept and become singles. */
    public void deleteAlbum(Long id) {
        Album album = albums.findById(id).orElseThrow(() -> ApiException.notFound("Album not found."));
        for (Track t : new ArrayList<>(album.getTracks())) {
            t.setAlbum(null);
        }
        albums.delete(album);
        deleteAfterCommit(album.getCoverPath());
    }

    // ---- Tracks ---------------------------------------------------------------

    public TrackDto createTrack(TrackRequest request, MultipartFile audio, MultipartFile cover) {
        if (!hasFile(audio)) {
            throw ApiException.badRequest("audio_required", "An audio file is required.");
        }
        Album album = resolveAlbum(request.albumId());
        List<Artist> trackArtists = resolveArtists(request);
        StoredFile storedAudio = null;
        StoredFile storedCover = null;
        try {
            storedAudio = storage.store(audio, MediaKind.AUDIO);
            if (hasFile(cover)) {
                storedCover = storage.store(cover, MediaKind.IMAGE);
            }
            Track track = new Track();
            applyMetadata(track, request, album, trackArtists);
            track.setAudioPath(storedAudio.path());
            track.setAudioContentType(storedAudio.contentType());
            track.setAudioSize(storedAudio.size());
            track.setCoverPath(storedCover == null ? null : storedCover.path());
            return mapper.track(tracks.saveAndFlush(track), java.util.Set.<Long>of());
        } catch (RuntimeException e) {
            discard(storedAudio);
            discard(storedCover);
            throw e;
        }
    }

    /** Audio and cover are optional on update; when provided they replace the existing files. */
    public TrackDto updateTrack(Long id, TrackRequest request, MultipartFile audio, MultipartFile cover) {
        Track track = tracks.findById(id).orElseThrow(() -> ApiException.notFound("Track not found."));
        Album album = resolveAlbum(request.albumId());
        List<Artist> trackArtists = resolveArtists(request);
        applyMetadata(track, request, album, trackArtists);
        if (hasFile(audio)) {
            StoredFile stored = storage.store(audio, MediaKind.AUDIO);
            deleteAfterCommit(track.getAudioPath());
            track.setAudioPath(stored.path());
            track.setAudioContentType(stored.contentType());
            track.setAudioSize(stored.size());
        }
        if (hasFile(cover)) {
            StoredFile stored = storage.store(cover, MediaKind.IMAGE);
            deleteAfterCommit(track.getCoverPath());
            track.setCoverPath(stored.path());
        }
        return mapper.track(track, java.util.Set.<Long>of());
    }

    public void deleteTrack(Long id) {
        Track track = tracks.findById(id).orElseThrow(() -> ApiException.notFound("Track not found."));
        favorites.deleteByTrackId(id);
        history.deleteByTrackId(id);
        playlistTracks.deleteByTrackId(id);
        track.getArtists().clear();
        tracks.delete(track);
        deleteAfterCommit(track.getAudioPath());
        deleteAfterCommit(track.getCoverPath());
    }

    // ---- helpers --------------------------------------------------------------

    private void apply(Album album, AlbumRequest request) {
        album.setName(request.name().trim());
        album.setReleaseDate(request.releaseDate());
        album.setLanguage(request.language().trim());
    }

    private void applyMetadata(Track track, TrackRequest request, Album album, List<Artist> trackArtists) {
        track.setTitle(request.title().trim());
        track.setDurationSeconds(request.durationSeconds());
        track.setGenre(Normalizer.blankToNull(request.genre()));
        track.setLanguage(request.language().trim());
        track.setAlbum(album);
        track.getArtists().clear();
        track.getArtists().addAll(trackArtists);
    }

    private Album resolveAlbum(Long albumId) {
        if (albumId == null) {
            return null;
        }
        return albums.findById(albumId).orElseThrow(() -> ApiException.notFound("Album not found."));
    }

    private List<Artist> resolveArtists(TrackRequest request) {
        List<Artist> found = artists.findAllById(request.artistIds());
        if (found.size() != request.artistIds().size()) {
            throw ApiException.notFound("One or more artists do not exist.");
        }
        return found;
    }

    private static boolean hasFile(MultipartFile file) {
        return file != null && !file.isEmpty();
    }

    private void discard(StoredFile file) {
        if (file != null) {
            storage.delete(file.path());
        }
    }

    /** Removes a file only once the database change that orphaned it has been committed. */
    private void deleteAfterCommit(String path) {
        if (path == null) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    storage.delete(path);
                }
            });
        } else {
            storage.delete(path);
        }
    }
}
