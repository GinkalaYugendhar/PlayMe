package com.jsp.playme.security;

import com.jsp.playme.domain.Role;

/** The authenticated principal placed in the security context by {@link JwtAuthFilter}. */
public record AuthUser(Long id, String email, Role role) {
}
