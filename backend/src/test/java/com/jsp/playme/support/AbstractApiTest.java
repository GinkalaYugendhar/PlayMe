package com.jsp.playme.support;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jsp.playme.bootstrap.DemoMedia;

/** Shared helpers for full-stack API tests (real Spring context, H2 database, MockMvc). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class AbstractApiTest {

    public static final String PASSWORD = "Secret123!";

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected ObjectMapper json;

    protected static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    protected static String bearer(String token) {
        return "Bearer " + token;
    }

    protected JsonNode body(org.springframework.test.web.servlet.MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }

    // ---- auth -----------------------------------------------------------------

    /** Registers a brand-new user and returns the full auth response. */
    protected JsonNode registerUser(String email) throws Exception {
        String payload = json.writeValueAsString(Map.of(
                "name", "Test User",
                "email", email,
                "gender", "PREFER_NOT_TO_SAY",
                "password", PASSWORD,
                "marketingOptIn", false));
        return body(mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated()).andReturn());
    }

    protected String newUserToken() throws Exception {
        return registerUser(unique("user") + "@example.com").get("accessToken").asText();
    }

    protected String adminToken() throws Exception {
        String payload = json.writeValueAsString(Map.of("identifier", "admin@test.local", "password", "Admin#12345"));
        return body(mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isOk()).andReturn()).get("accessToken").asText();
    }

    // ---- catalog fixtures (admin API) -----------------------------------------------

    protected MockMultipartFile part(String name, Object value) throws Exception {
        return new MockMultipartFile(name, "", "application/json", json.writeValueAsBytes(value));
    }

    protected MockMultipartFile imageFile(String name) {
        return new MockMultipartFile(name, "cover.png", "image/png", DemoMedia.cover(32, 200, 300, 1));
    }

    protected MockMultipartFile audioFile() {
        return new MockMultipartFile("audio", "song.wav", "audio/wav",
                DemoMedia.wav(3, 220.0, new int[] { 0, 4, 7 }, 90, 12));
    }

    protected MockMultipartHttpServletRequestBuilder adminMultipart(String url, String token) {
        MockMultipartHttpServletRequestBuilder builder = multipart(url);
        builder.header("Authorization", bearer(token));
        return builder;
    }

    protected JsonNode createArtist(String adminToken, String name) throws Exception {
        return body(mvc.perform(adminMultipart("/api/v1/admin/artists", adminToken)
                .file(part("data", Map.of("name", name, "bio", "Bio of " + name)))
                .file(imageFile("image")))
                .andExpect(status().isCreated()).andReturn());
    }

    protected JsonNode createAlbum(String adminToken, String name, String language) throws Exception {
        return body(mvc.perform(adminMultipart("/api/v1/admin/albums", adminToken)
                .file(part("data", Map.of("name", name, "releaseDate", "2026-02-01", "language", language)))
                .file(imageFile("cover")))
                .andExpect(status().isCreated()).andReturn());
    }

    protected JsonNode createTrack(String adminToken, String title, String language, Long albumId, Long... artistIds)
            throws Exception {
        java.util.Map<String, Object> data = new java.util.LinkedHashMap<>();
        data.put("title", title);
        data.put("durationSeconds", 12);
        data.put("genre", "Test");
        data.put("language", language);
        data.put("albumId", albumId);
        data.put("artistIds", java.util.List.of(artistIds));
        return body(mvc.perform(adminMultipart("/api/v1/admin/tracks", adminToken)
                .file(part("data", data))
                .file(audioFile()))
                .andExpect(status().isCreated()).andReturn());
    }
}
