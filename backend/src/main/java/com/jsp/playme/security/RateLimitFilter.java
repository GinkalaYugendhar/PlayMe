package com.jsp.playme.security;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Sliding-window limiter for credential endpoints (POST /api/v1/auth/**), keyed by client address.
 * In-memory: for several application instances, put a shared limiter (gateway / Redis) in front.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MILLIS = 60_000L;
    private static final int PURGE_THRESHOLD = 5_000;

    private final int maxPerWindow;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public RateLimitFilter(int maxPerWindow) {
        this.maxPerWindow = maxPerWindow;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return maxPerWindow <= 0 || !"POST".equals(request.getMethod())
                || !request.getRequestURI().startsWith("/api/v1/auth/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long now = System.currentTimeMillis();
        if (hits.size() > PURGE_THRESHOLD) {
            hits.entrySet().removeIf(e -> {
                synchronized (e.getValue()) {
                    Long last = e.getValue().peekLast();
                    return last == null || now - last > WINDOW_MILLIS;
                }
            });
        }
        Deque<Long> window = hits.computeIfAbsent(request.getRemoteAddr(), k -> new ArrayDeque<>());
        boolean limited;
        synchronized (window) {
            while (!window.isEmpty() && now - window.peekFirst() > WINDOW_MILLIS) {
                window.pollFirst();
            }
            limited = window.size() >= maxPerWindow;
            if (!limited) {
                window.addLast(now);
            }
        }
        if (limited) {
            response.setHeader("Retry-After", "60");
            ErrorResponses.write(response, 429, "Too Many Requests", "rate_limited",
                    "Too many attempts. Please wait a minute and try again.");
            return;
        }
        chain.doFilter(request, response);
    }
}
