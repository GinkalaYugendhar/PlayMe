package com.jsp.playme.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.Test;

class TokenUtilTest {

    @Test
    void sha256MatchesKnownVector() {
        assertThat(TokenUtil.sha256("abc"))
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    @Test
    void tokensAreUniqueUrlSafeAndLong() {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 500; i++) {
            String token = TokenUtil.newToken();
            assertThat(token).matches("[A-Za-z0-9_-]{43}");
            assertThat(seen.add(token)).isTrue();
        }
    }
}
