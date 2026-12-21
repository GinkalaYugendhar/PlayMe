package com.jsp.playme.storage;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.jsp.playme.config.PlaymeProperties;
import com.jsp.playme.exception.ApiException;

@Service
public class LocalStorageService implements StorageService {

    private static final Logger log = LoggerFactory.getLogger(LocalStorageService.class);

    private final Path root;
    private final long maxAudioBytes;
    private final long maxImageBytes;

    public LocalStorageService(PlaymeProperties props) {
        this.root = Paths.get(props.storage().root()).toAbsolutePath().normalize();
        this.maxAudioBytes = props.storage().maxAudioBytes();
        this.maxImageBytes = props.storage().maxImageBytes();
        try {
            Files.createDirectories(root.resolve(MediaKind.AUDIO.directory()));
            Files.createDirectories(root.resolve(MediaKind.IMAGE.directory()));
        } catch (IOException e) {
            throw new IllegalStateException("Cannot create media directory " + root, e);
        }
    }

    @Override
    public StoredFile store(MultipartFile file, MediaKind kind) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("file_missing", "A file is required.");
        }
        checkSize(file.getSize(), kind);
        byte[] head = new byte[MediaSniffer.HEAD_BYTES];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(head, 0, head.length);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "storage_error", "Could not read the upload.");
        }
        MediaSniffer.Detected detected = detect(Arrays.copyOf(head, read), kind);
        String relative = newPath(kind, detected.extension());
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, resolve(relative));
        } catch (IOException e) {
            log.error("Failed to store upload", e);
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "storage_error", "Could not save the upload.");
        }
        return new StoredFile(relative, detected.contentType(), file.getSize());
    }

    @Override
    public StoredFile store(byte[] content, MediaKind kind) {
        if (content == null || content.length == 0) {
            throw ApiException.badRequest("file_missing", "A file is required.");
        }
        checkSize(content.length, kind);
        MediaSniffer.Detected detected = detect(Arrays.copyOf(content, Math.min(content.length, MediaSniffer.HEAD_BYTES)), kind);
        String relative = newPath(kind, detected.extension());
        try {
            Files.write(resolve(relative), content);
        } catch (IOException e) {
            log.error("Failed to store content", e);
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "storage_error", "Could not save the file.");
        }
        return new StoredFile(relative, detected.contentType(), content.length);
    }

    @Override
    public Resource load(String path) {
        if (path == null || path.isBlank()) {
            throw ApiException.notFound("File not found.");
        }
        Path file = resolve(path);
        if (!Files.isRegularFile(file)) {
            throw ApiException.notFound("File not found.");
        }
        return new FileSystemResource(file);
    }

    @Override
    public void delete(String path) {
        if (path == null || path.isBlank()) {
            return;
        }
        try {
            Files.deleteIfExists(resolve(path));
        } catch (IOException | ApiException e) {
            log.warn("Could not delete media file {}: {}", path, e.getMessage());
        }
    }

    private void checkSize(long size, MediaKind kind) {
        long max = kind == MediaKind.AUDIO ? maxAudioBytes : maxImageBytes;
        if (size > max) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "file_too_large",
                    "The file is too large (limit " + (max / (1024 * 1024)) + " MB).");
        }
    }

    private MediaSniffer.Detected detect(byte[] head, MediaKind kind) {
        if (kind == MediaKind.AUDIO) {
            return MediaSniffer.audio(head).orElseThrow(() -> ApiException.badRequest("unsupported_media",
                    "Unsupported audio format. Use MP3, M4A, OGG, FLAC or WAV."));
        }
        return MediaSniffer.image(head).orElseThrow(() -> ApiException.badRequest("unsupported_media",
                "Unsupported image format. Use JPG, PNG, WEBP or GIF."));
    }

    private String newPath(MediaKind kind, String extension) {
        return kind.directory() + "/" + UUID.randomUUID() + "." + extension;
    }

    /** Resolves a relative path and guarantees it stays inside the storage root. */
    private Path resolve(String relative) {
        Path resolved = root.resolve(relative).normalize();
        if (!resolved.startsWith(root)) {
            throw ApiException.badRequest("invalid_path", "Invalid file path.");
        }
        return resolved;
    }
}
