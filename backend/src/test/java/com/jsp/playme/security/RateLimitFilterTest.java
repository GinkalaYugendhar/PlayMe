package com.jsp.playme.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RateLimitFilterTest {

    private static MockHttpServletResponse call(RateLimitFilter filter, String method, String uri, String ip)
            throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, uri);
        request.setRemoteAddr(ip);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response;
    }

    @Test
    void blocksAfterLimitPerClient() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(3);
        for (int i = 0; i < 3; i++) {
            assertThat(call(filter, "POST", "/api/v1/auth/login", "10.0.0.1").getStatus()).isEqualTo(200);
        }
        MockHttpServletResponse blocked = call(filter, "POST", "/api/v1/auth/login", "10.0.0.1");
        assertThat(blocked.getStatus()).isEqualTo(429);
        assertThat(blocked.getHeader("Retry-After")).isEqualTo("60");
        assertThat(blocked.getContentAsString()).contains("rate_limited");
        // another client is unaffected
        assertThat(call(filter, "POST", "/api/v1/auth/login", "10.0.0.2").getStatus()).isEqualTo(200);
    }

    @Test
    void ignoresReadsAndNonAuthPaths() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(1);
        for (int i = 0; i < 5; i++) {
            assertThat(call(filter, "GET", "/api/v1/auth/availability", "10.0.0.3").getStatus()).isEqualTo(200);
            assertThat(call(filter, "POST", "/api/v1/playlists", "10.0.0.3").getStatus()).isEqualTo(200);
        }
    }

    @Test
    void zeroDisablesLimiting() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(0);
        for (int i = 0; i < 20; i++) {
            assertThat(call(filter, "POST", "/api/v1/auth/login", "10.0.0.4").getStatus()).isEqualTo(200);
        }
    }
}
