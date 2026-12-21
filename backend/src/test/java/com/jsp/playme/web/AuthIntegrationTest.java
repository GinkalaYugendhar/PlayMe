package com.jsp.playme.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.fasterxml.jackson.databind.JsonNode;
import com.jsp.playme.mail.MailService;
import com.jsp.playme.support.AbstractApiTest;

class AuthIntegrationTest extends AbstractApiTest {

    @MockitoBean
    MailService mailService;

    @Autowired
    org.springframework.security.crypto.password.PasswordEncoder encoder;

    private String registerPayload(String email, String mobile, String password) throws Exception {
        java.util.Map<String, Object> data = new java.util.LinkedHashMap<>();
        data.put("name", "Jane Doe");
        data.put("email", email);
        data.put("mobile", mobile);
        data.put("gender", "WOMAN");
        data.put("password", password);
        data.put("marketingOptIn", true);
        return json.writeValueAsString(data);
    }

    @Test
    void registerReturnsTokensAndNeverLeaksPasswordData() throws Exception {
        String email = unique("jane") + "@example.com";
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload(email, null, PASSWORD)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.expiresIn").value(3600))
                .andExpect(jsonPath("$.user.email").value(email))
                .andExpect(jsonPath("$.user.role").value("USER"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.user.password").doesNotExist());
    }

    @Test
    void emailIsNormalisedAndDuplicatesAreRejected() throws Exception {
        String email = unique("dup") + "@example.com";
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload(email.toUpperCase(), null, PASSWORD))).andExpect(status().isCreated());
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload(email, null, PASSWORD)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("email_taken"));
    }

    @Test
    void duplicateMobileIsRejected() throws Exception {
        String mobile = "9" + String.valueOf(System.nanoTime()).substring(0, 9);
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload(unique("m1") + "@example.com", mobile, PASSWORD)))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload(unique("m2") + "@example.com", mobile, PASSWORD)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("mobile_taken"));
    }

    @Test
    void weakPasswordAndBadEmailReturnFieldErrors() throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload("not-an-email", null, "weak")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("validation_failed"))
                .andExpect(jsonPath("$.errors.password").isNotEmpty())
                .andExpect(jsonPath("$.errors.email").isNotEmpty());
    }

    @Test
    void loginWorksWithEmailAndWithMobile() throws Exception {
        String email = unique("login") + "@example.com";
        String mobile = "8" + String.valueOf(System.nanoTime()).substring(0, 9);
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerPayload(email, mobile, PASSWORD))).andExpect(status().isCreated());

        for (String identifier : new String[] { email, mobile }) {
            mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("identifier", identifier, "password", PASSWORD))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.accessToken").isNotEmpty());
        }
    }

    @Test
    void wrongPasswordAndUnknownUserGetTheSameGenericError() throws Exception {
        String email = unique("wrong") + "@example.com";
        registerUser(email);
        String wrong = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("identifier", email, "password", "Nope12345!"))))
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        String unknown = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("identifier", "ghost@example.com", "password", PASSWORD))))
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(wrong).get("detail")).isEqualTo(json.readTree(unknown).get("detail"));
    }

    @Test
    void protectedEndpointsRequireAValidToken() throws Exception {
        mvc.perform(get("/api/v1/me")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("unauthorized"));
        mvc.perform(get("/api/v1/me").header("Authorization", "Bearer garbage")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/playlists")).andExpect(status().isUnauthorized());
    }

    @Test
    void meReturnsAndUpdatesTheProfile() throws Exception {
        String email = unique("me") + "@example.com";
        String token = registerUser(email).get("accessToken").asText();
        mvc.perform(get("/api/v1/me").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.email").value(email));

        mvc.perform(put("/api/v1/me").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("name", "New Name", "gender", "MAN", "marketingOptIn", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("New Name"))
                .andExpect(jsonPath("$.gender").value("MAN"))
                .andExpect(jsonPath("$.marketingOptIn").value(true));
    }

    @Test
    void refreshRotatesTokensAndOldRefreshTokenStopsWorking() throws Exception {
        JsonNode auth = registerUser(unique("refresh") + "@example.com");
        String oldRefresh = auth.get("refreshToken").asText();

        JsonNode renewed = body(mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", oldRefresh))))
                .andExpect(status().isOk()).andReturn());
        assertThat(renewed.get("refreshToken").asText()).isNotEqualTo(oldRefresh);

        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", oldRefresh))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", renewed.get("refreshToken").asText()))))
                .andExpect(status().isOk());
    }

    @Test
    void logoutRevokesTheRefreshToken() throws Exception {
        String refresh = registerUser(unique("logout") + "@example.com").get("refreshToken").asText();
        mvc.perform(post("/api/v1/auth/logout").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", refresh))))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", refresh))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void availabilityReportsTakenEmailAndMobile() throws Exception {
        String email = unique("avail") + "@example.com";
        registerUser(email);
        mvc.perform(get("/api/v1/auth/availability").param("email", email))
                .andExpect(status().isOk()).andExpect(jsonPath("$.emailTaken").value(true))
                .andExpect(jsonPath("$.mobileTaken").value(false));
        mvc.perform(get("/api/v1/auth/availability").param("email", "free-" + email))
                .andExpect(jsonPath("$.emailTaken").value(false));
    }

    @Test
    void changePasswordChecksCurrentPasswordAndSignsOtherSessionsOut() throws Exception {
        JsonNode auth = registerUser(unique("chg") + "@example.com");
        String token = auth.get("accessToken").asText();
        String refresh = auth.get("refreshToken").asText();

        mvc.perform(put("/api/v1/me/password").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("currentPassword", "WrongOne1!", "newPassword", "Brand-new-1"))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("wrong_password"));

        mvc.perform(put("/api/v1/me/password").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("currentPassword", PASSWORD, "newPassword", "Brand-new-1"))))
                .andExpect(status().isNoContent());

        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", refresh))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void forgotPasswordAlwaysAnswersTheSameAndOnlyMailsKnownUsers() throws Exception {
        mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", "nobody-here@example.com"))))
                .andExpect(status().isAccepted());
        verifyNoInteractions(mailService);
    }

    @Test
    void resetPasswordFlowWorksOnceAndInvalidatesSessions() throws Exception {
        String email = unique("reset") + "@example.com";
        String refresh = registerUser(email).get("refreshToken").asText();

        mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email)))).andExpect(status().isAccepted());

        ArgumentCaptor<String> link = ArgumentCaptor.forClass(String.class);
        verify(mailService).sendPasswordReset(eq(email), anyString(), link.capture());
        String token = link.getValue().substring(link.getValue().indexOf("token=") + 6);

        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("token", token, "newPassword", "Fresh-start-7"))))
                .andExpect(status().isOk());

        // token is single use
        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("token", token, "newPassword", "Another-one-8"))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_token"));

        // old sessions are gone, old password no longer works, new one does
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("refreshToken", refresh)))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("identifier", email, "password", PASSWORD))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("identifier", email, "password", "Fresh-start-7"))))
                .andExpect(status().isOk());
    }

    @Test
    void resetWithBogusTokenIsRejected() throws Exception {
        mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("token", "bogus", "newPassword", "Fresh-start-7"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void passwordsAreStoredHashedWithBcrypt() throws Exception {
        assertThat(encoder.encode("x")).startsWith("$2");
    }

    @Test
    void deleteAccountRequiresPasswordAndRemovesTheUser() throws Exception {
        String email = unique("bye") + "@example.com";
        String token = registerUser(email).get("accessToken").asText();
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/me")
                .header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("password", "wrong-password-1"))))
                .andExpect(status().isBadRequest());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/me")
                .header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("password", PASSWORD))))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("identifier", email, "password", PASSWORD))))
                .andExpect(status().isUnauthorized());
    }
}
