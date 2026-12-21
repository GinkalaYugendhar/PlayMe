package com.jsp.playme.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import com.fasterxml.jackson.databind.JsonNode;
import com.jsp.playme.support.AbstractApiTest;

class CatalogIntegrationTest extends AbstractApiTest {

    // ---- authorisation -----------------------------------------------------------

    @Test
    void adminEndpointsRejectAnonymousAndRegularUsers() throws Exception {
        mvc.perform(get("/api/v1/admin/stats")).andExpect(status().isUnauthorized());
        String userToken = newUserToken();
        mvc.perform(get("/api/v1/admin/stats").header("Authorization", bearer(userToken)))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("forbidden"));
        mvc.perform(adminMultipart("/api/v1/admin/artists", userToken)
                .file(part("data", Map.of("name", "Sneaky")))).andExpect(status().isForbidden());
    }

    @Test
    void adminCanReadStats() throws Exception {
        mvc.perform(get("/api/v1/admin/stats").header("Authorization", bearer(adminToken())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.users").isNumber())
                .andExpect(jsonPath("$.tracks").isNumber());
    }

    // ---- admin catalog management --------------------------------------------------

    @Test
    void adminUploadsATrackAndItAppearsInTheCatalog() throws Exception {
        String admin = adminToken();
        String artistName = unique("Artist");
        JsonNode artist = createArtist(admin, artistName);
        JsonNode album = createAlbum(admin, unique("Album"), "Hindi");
        String title = unique("Song");
        JsonNode track = createTrack(admin, title, "Hindi", album.get("id").asLong(), artist.get("id").asLong());

        assertThat(track.get("title").asText()).isEqualTo(title);
        assertThat(track.get("artists").get(0).get("name").asText()).isEqualTo(artistName);
        assertThat(track.get("audioUrl").asText()).isEqualTo("/api/v1/tracks/" + track.get("id").asLong() + "/audio");
        assertThat(track.get("coverUrl").asText()).contains("/albums/"); // falls back to the album cover

        // public listing, filtered by language and text
        mvc.perform(get("/api/v1/tracks").param("q", title).param("language", "Hindi"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title").value(title));
        mvc.perform(get("/api/v1/tracks").param("q", title).param("language", "Tamil"))
                .andExpect(jsonPath("$.totalElements").value(0));

        // album detail lists its tracks, artist detail shows the popular tracks and albums
        mvc.perform(get("/api/v1/albums/" + album.get("id").asLong()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tracks[0].title").value(title))
                .andExpect(jsonPath("$.artists[0].name").value(artistName))
                .andExpect(jsonPath("$.durationSeconds").value(12));
        mvc.perform(get("/api/v1/artists/" + artist.get("id").asLong()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trackCount").value(1))
                .andExpect(jsonPath("$.popularTracks[0].title").value(title))
                .andExpect(jsonPath("$.albums[0].name").exists());

        // search spans tracks, artists and albums
        mvc.perform(get("/api/v1/search").param("q", artistName))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artists[0].name").value(artistName))
                .andExpect(jsonPath("$.tracks[0].title").value(title));

        // facets include the new language
        String facets = mvc.perform(get("/api/v1/catalog/facets")).andReturn().getResponse().getContentAsString();
        assertThat(facets).contains("Hindi");
    }

    @Test
    void audioSupportsRangeRequestsForSeeking() throws Exception {
        String admin = adminToken();
        JsonNode artist = createArtist(admin, unique("RangeArtist"));
        JsonNode track = createTrack(admin, unique("RangeSong"), "English", null, artist.get("id").asLong());
        String url = track.get("audioUrl").asText();

        var full = mvc.perform(get(url)).andExpect(status().isOk())
                .andExpect(header().string("Accept-Ranges", "bytes"))
                .andExpect(header().string("Content-Type", "audio/wav")).andReturn();
        int size = full.getResponse().getContentAsByteArray().length;
        assertThat(size).isGreaterThan(1000);

        mvc.perform(get(url).header("Range", "bytes=0-99"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes 0-99/" + size))
                .andExpect(header().longValue("Content-Length", 100));
    }

    @Test
    void invalidUploadsAreRejected() throws Exception {
        String admin = adminToken();
        JsonNode artist = createArtist(admin, unique("BadUpload"));
        java.util.Map<String, Object> data = new java.util.LinkedHashMap<>();
        data.put("title", "Fake");
        data.put("durationSeconds", 10);
        data.put("language", "English");
        data.put("artistIds", java.util.List.of(artist.get("id").asLong()));

        MockMultipartFile text = new MockMultipartFile("audio", "song.mp3", "audio/mpeg", "not audio".getBytes());
        mvc.perform(adminMultipart("/api/v1/admin/tracks", admin).file(part("data", data)).file(text))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("unsupported_media"));

        // missing audio part
        mvc.perform(adminMultipart("/api/v1/admin/tracks", admin).file(part("data", data)))
                .andExpect(status().isBadRequest());

        // no artists
        data.put("artistIds", java.util.List.of());
        mvc.perform(adminMultipart("/api/v1/admin/tracks", admin).file(part("data", data)).file(audioFile()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.artistIds").exists());
    }

    @Test
    void duplicateArtistNamesAreRejectedCaseInsensitively() throws Exception {
        String admin = adminToken();
        String name = unique("Dupe");
        createArtist(admin, name);
        mvc.perform(adminMultipart("/api/v1/admin/artists", admin).file(part("data", Map.of("name", name.toUpperCase()))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("artist_exists"));
    }

    @Test
    void adminCanEditAndDeleteTracksAndTheirFilesAreRemoved() throws Exception {
        String admin = adminToken();
        JsonNode artist = createArtist(admin, unique("Editor"));
        JsonNode track = createTrack(admin, unique("Old"), "English", null, artist.get("id").asLong());
        long id = track.get("id").asLong();

        java.util.Map<String, Object> data = new java.util.LinkedHashMap<>();
        data.put("title", "Renamed");
        data.put("durationSeconds", 15);
        data.put("genre", "Jazz");
        data.put("language", "English");
        data.put("artistIds", java.util.List.of(artist.get("id").asLong()));
        mvc.perform(adminMultipart("/api/v1/admin/tracks/" + id, admin).file(part("data", data))
                .with(request -> {
                    request.setMethod("PUT");
                    return request;
                }))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Renamed"))
                .andExpect(jsonPath("$.genre").value("Jazz"));

        mvc.perform(delete("/api/v1/admin/tracks/" + id).header("Authorization", bearer(admin)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/tracks/" + id)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/tracks/" + id + "/audio")).andExpect(status().isNotFound());
    }

    @Test
    void artistWithSoleTracksCannotBeDeletedButAlbumDeletionKeepsTracks() throws Exception {
        String admin = adminToken();
        JsonNode artist = createArtist(admin, unique("Sole"));
        JsonNode album = createAlbum(admin, unique("Doomed"), "English");
        JsonNode track = createTrack(admin, unique("Kept"), "English", album.get("id").asLong(),
                artist.get("id").asLong());

        mvc.perform(delete("/api/v1/admin/artists/" + artist.get("id").asLong()).header("Authorization", bearer(admin)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("artist_has_tracks"));

        mvc.perform(delete("/api/v1/admin/albums/" + album.get("id").asLong()).header("Authorization", bearer(admin)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/tracks/" + track.get("id").asLong()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.album").isEmpty());

        mvc.perform(delete("/api/v1/admin/tracks/" + track.get("id").asLong()).header("Authorization", bearer(admin)))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/v1/admin/artists/" + artist.get("id").asLong()).header("Authorization", bearer(admin)))
                .andExpect(status().isNoContent());
    }

    @Test
    void unknownResourcesReturnProblemJson() throws Exception {
        mvc.perform(get("/api/v1/tracks/999999")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("not_found"));
        mvc.perform(get("/api/v1/artists/999999")).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/albums/999999")).andExpect(status().isNotFound());
    }

    // ---- listener features ---------------------------------------------------------------

    @Test
    void likingIsPerUserIdempotentAndUpdatesCounts() throws Exception {
        String admin = adminToken();
        JsonNode artist = createArtist(admin, unique("Liked"));
        long trackId = createTrack(admin, unique("Likeable"), "English", null, artist.get("id").asLong()).get("id").asLong();
        String alice = newUserToken();
        String bob = newUserToken();

        mvc.perform(put("/api/v1/me/favorites/" + trackId).header("Authorization", bearer(alice)))
                .andExpect(status().isNoContent());
        mvc.perform(put("/api/v1/me/favorites/" + trackId).header("Authorization", bearer(alice)))
                .andExpect(status().isNoContent()); // idempotent
        mvc.perform(put("/api/v1/me/favorites/" + trackId).header("Authorization", bearer(bob)))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/tracks/" + trackId).header("Authorization", bearer(alice)))
                .andExpect(jsonPath("$.liked").value(true)).andExpect(jsonPath("$.likes").value(2));
        mvc.perform(get("/api/v1/tracks/" + trackId)) // anonymous
                .andExpect(jsonPath("$.liked").value(false));
        mvc.perform(get("/api/v1/me/favorites").header("Authorization", bearer(alice)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(trackId));

        mvc.perform(delete("/api/v1/me/favorites/" + trackId).header("Authorization", bearer(alice)))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/v1/me/favorites/" + trackId).header("Authorization", bearer(alice)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/tracks/" + trackId).header("Authorization", bearer(alice)))
                .andExpect(jsonPath("$.liked").value(false)).andExpect(jsonPath("$.likes").value(1));

        mvc.perform(put("/api/v1/me/favorites/999999").header("Authorization", bearer(alice)))
                .andExpect(status().isNotFound());
        mvc.perform(put("/api/v1/me/favorites/" + trackId)).andExpect(status().isUnauthorized());
    }

    @Test
    void followingAnArtistIsReflectedInTheArtistDetail() throws Exception {
        String admin = adminToken();
        long artistId = createArtist(admin, unique("Followed")).get("id").asLong();
        String user = newUserToken();
        mvc.perform(put("/api/v1/me/following/" + artistId).header("Authorization", bearer(user)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/artists/" + artistId).header("Authorization", bearer(user)))
                .andExpect(jsonPath("$.following").value(true)).andExpect(jsonPath("$.followers").value(1));
        mvc.perform(get("/api/v1/me/following").header("Authorization", bearer(user)))
                .andExpect(jsonPath("$[0].id").value(artistId));
        mvc.perform(delete("/api/v1/me/following/" + artistId).header("Authorization", bearer(user)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/artists/" + artistId).header("Authorization", bearer(user)))
                .andExpect(jsonPath("$.following").value(false)).andExpect(jsonPath("$.followers").value(0));
    }

    @Test
    void recordingAPlayCountsItAndFeedsRecentlyPlayed() throws Exception {
        String admin = adminToken();
        long artistId = createArtist(admin, unique("Played")).get("id").asLong();
        long trackId = createTrack(admin, unique("Heard"), "English", null, artistId).get("id").asLong();
        String user = newUserToken();

        mvc.perform(post("/api/v1/tracks/" + trackId + "/play")).andExpect(status().isNoContent()); // anonymous
        mvc.perform(post("/api/v1/tracks/" + trackId + "/play").header("Authorization", bearer(user)))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/tracks/" + trackId)).andExpect(jsonPath("$.plays").value(2));
        mvc.perform(get("/api/v1/me/recent").header("Authorization", bearer(user)))
                .andExpect(jsonPath("$[0].id").value(trackId));
        mvc.perform(get("/api/v1/home").header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recent[0].id").value(trackId))
                .andExpect(jsonPath("$.popular").isArray()).andExpect(jsonPath("$.newest").isArray())
                .andExpect(jsonPath("$.artists").isArray()).andExpect(jsonPath("$.albums").isArray());
        mvc.perform(post("/api/v1/tracks/999999/play")).andExpect(status().isNotFound());
    }

    // ---- playlists -------------------------------------------------------------------------

    @Test
    void playlistLifecycleAndOwnership() throws Exception {
        String admin = adminToken();
        long artistId = createArtist(admin, unique("PL")).get("id").asLong();
        long t1 = createTrack(admin, unique("One"), "English", null, artistId).get("id").asLong();
        long t2 = createTrack(admin, unique("Two"), "English", null, artistId).get("id").asLong();
        String owner = newUserToken();
        String stranger = newUserToken();

        JsonNode playlist = body(mvc.perform(post("/api/v1/playlists").header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("name", "Road trip", "description", "Windows down", "shared", false))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("Road trip"))
                .andExpect(jsonPath("$.mine").value(true)).andReturn());
        long id = playlist.get("id").asLong();

        for (long trackId : new long[] { t1, t2 }) {
            mvc.perform(post("/api/v1/playlists/" + id + "/tracks").header("Authorization", bearer(owner))
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("trackId", trackId))))
                    .andExpect(status().isOk());
        }
        mvc.perform(post("/api/v1/playlists/" + id + "/tracks").header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("trackId", t1))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("already_in_playlist"));

        mvc.perform(get("/api/v1/playlists/" + id).header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.trackCount").value(2))
                .andExpect(jsonPath("$.durationSeconds").value(24))
                .andExpect(jsonPath("$.tracks[0].id").value(t1)).andExpect(jsonPath("$.tracks[1].id").value(t2));
        mvc.perform(get("/api/v1/playlists").header("Authorization", bearer(owner)))
                .andExpect(jsonPath("$[0].id").value(id)).andExpect(jsonPath("$[0].tracks").isEmpty());

        // private: invisible to strangers and anonymous callers, and they cannot modify it
        mvc.perform(get("/api/v1/playlists/" + id).header("Authorization", bearer(stranger))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/playlists/" + id)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/playlists/" + id).header("Authorization", bearer(stranger))).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/playlists/" + id + "/tracks").header("Authorization", bearer(stranger))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("trackId", t1))))
                .andExpect(status().isNotFound());

        // share it: now anyone with the link can open it, but still not edit it
        mvc.perform(put("/api/v1/playlists/" + id).header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("name", "Road trip", "shared", true))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.shared").value(true));
        mvc.perform(get("/api/v1/playlists/" + id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.mine").value(false)).andExpect(jsonPath("$.tracks.length()").value(2));

        // remove a track, then delete the playlist
        mvc.perform(delete("/api/v1/playlists/" + id + "/tracks/" + t1).header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.trackCount").value(1))
                .andExpect(jsonPath("$.tracks[0].id").value(t2));
        mvc.perform(delete("/api/v1/playlists/" + id).header("Authorization", bearer(owner)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/playlists/" + id).header("Authorization", bearer(owner))).andExpect(status().isNotFound());
    }

    @Test
    void playlistNameIsRequired() throws Exception {
        mvc.perform(post("/api/v1/playlists").header("Authorization", bearer(newUserToken()))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("name", "  ", "shared", false))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.name").exists());
    }

    // ---- admin user management -------------------------------------------------------------

    @Test
    void adminCanDisableAUserWhichInvalidatesTheirAccess() throws Exception {
        String admin = adminToken();
        String email = unique("victim") + "@example.com";
        JsonNode auth = registerUser(email);
        long userId = auth.get("user").get("id").asLong();

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                "/api/v1/admin/users/" + userId + "/enabled").header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.enabled").value(false));

        mvc.perform(get("/api/v1/me").header("Authorization", bearer(auth.get("accessToken").asText())))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("identifier", email, "password", PASSWORD))))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", auth.get("refreshToken").asText()))))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/api/v1/admin/users").param("q", email).header("Authorization", bearer(admin)))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    // ---- platform ---------------------------------------------------------------------------

    @Test
    void healthEndpointIsPublicAndOtherActuatorEndpointsAreNot() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get("/actuator/env")).andExpect(status().is4xxClientError());
    }

    @Test
    void responsesCarrySecurityHeaders() throws Exception {
        mvc.perform(get("/api/v1/catalog/facets"))
                .andExpect(header().string("Content-Security-Policy", org.hamcrest.Matchers.containsString("default-src 'self'")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"));
    }
}
