package com.jsp.playme.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jsp.playme.domain.User;
import com.jsp.playme.dto.AdminDtos.Stats;
import com.jsp.playme.dto.PageResponse;
import com.jsp.playme.dto.UserDtos.UserDto;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.repository.AlbumRepository;
import com.jsp.playme.repository.ArtistRepository;
import com.jsp.playme.repository.PlaylistRepository;
import com.jsp.playme.repository.RefreshTokenRepository;
import com.jsp.playme.repository.TrackRepository;
import com.jsp.playme.repository.UserRepository;
import com.jsp.playme.security.AuthUser;

/** Platform-level administration: dashboard numbers and user management. */
@Service
@Transactional
public class AdminService {

    private final UserRepository users;
    private final TrackRepository tracks;
    private final ArtistRepository artists;
    private final AlbumRepository albums;
    private final PlaylistRepository playlists;
    private final RefreshTokenRepository refreshTokens;

    public AdminService(UserRepository users, TrackRepository tracks, ArtistRepository artists,
            AlbumRepository albums, PlaylistRepository playlists, RefreshTokenRepository refreshTokens) {
        this.users = users;
        this.tracks = tracks;
        this.artists = artists;
        this.albums = albums;
        this.playlists = playlists;
        this.refreshTokens = refreshTokens;
    }

    @Transactional(readOnly = true)
    public Stats stats() {
        return new Stats(users.count(), tracks.count(), artists.count(), albums.count(), playlists.count(),
                tracks.totalPlays());
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> users(String q, int page, int size) {
        Page<User> result = users.search(q == null ? "" : q.trim(),
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100),
                        Sort.by(Sort.Direction.DESC, "createdAt")));
        return PageResponse.of(result, result.getContent().stream().map(UserDto::from).toList());
    }

    public UserDto setEnabled(AuthUser actor, Long userId, boolean enabled) {
        if (actor.id().equals(userId)) {
            throw ApiException.badRequest("self_change", "You cannot change your own account status.");
        }
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User not found."));
        user.setEnabled(enabled);
        if (!enabled) {
            refreshTokens.revokeAllForUser(userId);
        }
        return UserDto.from(user);
    }
}
