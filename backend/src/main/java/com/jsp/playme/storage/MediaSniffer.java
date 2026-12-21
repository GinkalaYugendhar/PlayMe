package com.jsp.playme.storage;

import java.util.Optional;

/**
 * Identifies audio and image formats from their leading bytes ("magic numbers") so we never trust the
 * client-supplied file name or content type.
 */
public final class MediaSniffer {

    /** Number of leading bytes needed to identify any supported format. */
    public static final int HEAD_BYTES = 16;

    public record Detected(String contentType, String extension) {
    }

    private MediaSniffer() {
    }

    public static Optional<Detected> audio(byte[] h) {
        if (h == null || h.length < 4) {
            return Optional.empty();
        }
        if (startsWith(h, 0, "ID3")) {
            return detected("audio/mpeg", "mp3");
        }
        // MPEG audio frame sync: 11 set bits, with a valid layer
        if ((h[0] & 0xFF) == 0xFF && (h[1] & 0xE0) == 0xE0 && (h[1] & 0x06) != 0) {
            return detected("audio/mpeg", "mp3");
        }
        if (startsWith(h, 0, "OggS")) {
            return detected("audio/ogg", "ogg");
        }
        if (startsWith(h, 0, "fLaC")) {
            return detected("audio/flac", "flac");
        }
        if (h.length >= 12 && startsWith(h, 0, "RIFF") && startsWith(h, 8, "WAVE")) {
            return detected("audio/wav", "wav");
        }
        if (h.length >= 12 && startsWith(h, 4, "ftyp")) {
            return detected("audio/mp4", "m4a");
        }
        return Optional.empty();
    }

    public static Optional<Detected> image(byte[] h) {
        if (h == null || h.length < 4) {
            return Optional.empty();
        }
        if ((h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) {
            return detected("image/jpeg", "jpg");
        }
        if ((h[0] & 0xFF) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G') {
            return detected("image/png", "png");
        }
        if (startsWith(h, 0, "GIF8")) {
            return detected("image/gif", "gif");
        }
        if (h.length >= 12 && startsWith(h, 0, "RIFF") && startsWith(h, 8, "WEBP")) {
            return detected("image/webp", "webp");
        }
        return Optional.empty();
    }

    private static Optional<Detected> detected(String contentType, String extension) {
        return Optional.of(new Detected(contentType, extension));
    }

    private static boolean startsWith(byte[] data, int offset, String ascii) {
        if (data.length < offset + ascii.length()) {
            return false;
        }
        for (int i = 0; i < ascii.length(); i++) {
            if (data[offset + i] != (byte) ascii.charAt(i)) {
                return false;
            }
        }
        return true;
    }
}
