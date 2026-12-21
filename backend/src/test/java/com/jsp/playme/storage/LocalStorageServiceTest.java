package com.jsp.playme.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.web.MockMultipartFile;

import com.jsp.playme.bootstrap.DemoMedia;
import com.jsp.playme.exception.ApiException;
import com.jsp.playme.support.TestProps;

class LocalStorageServiceTest {

    @TempDir
    Path root;

    LocalStorageService storage;

    @BeforeEach
    void setUp() {
        storage = new LocalStorageService(TestProps.create("x".repeat(40), Duration.ofMinutes(1), root.toString()));
    }

    private static byte[] wav() {
        return DemoMedia.wav(1, 220.0, new int[] { 0, 4, 7 }, 90, 2);
    }

    @Test
    void storesValidAudioUnderGeneratedName() throws Exception {
        MockMultipartFile upload = new MockMultipartFile("audio", "../../evil name.mp3", "audio/mpeg", wav());
        StoredFile stored = storage.store(upload, MediaKind.AUDIO);
        assertThat(stored.path()).matches("audio/[0-9a-f-]{36}\\.wav");
        assertThat(stored.contentType()).isEqualTo("audio/wav");
        assertThat(Files.exists(root.resolve(stored.path()))).isTrue();
        Resource resource = storage.load(stored.path());
        assertThat(resource.contentLength()).isEqualTo(wav().length);
    }

    @Test
    void rejectsTextDisguisedAsAudio() {
        MockMultipartFile fake = new MockMultipartFile("audio", "song.mp3", "audio/mpeg",
                "definitely not audio".getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> storage.store(fake, MediaKind.AUDIO))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("unsupported_media"));
    }

    @Test
    void rejectsAudioPassedAsImageAndEmptyFiles() {
        MockMultipartFile audio = new MockMultipartFile("cover", "c.png", "image/png", wav());
        assertThatThrownBy(() -> storage.store(audio, MediaKind.IMAGE)).isInstanceOf(ApiException.class);
        MockMultipartFile empty = new MockMultipartFile("audio", "a.mp3", "audio/mpeg", new byte[0]);
        assertThatThrownBy(() -> storage.store(empty, MediaKind.AUDIO)).isInstanceOf(ApiException.class);
    }

    @Test
    void enforcesSizeLimit() {
        // test limit for images is 1,000,000 bytes
        byte[] big = new byte[1_000_001];
        big[0] = (byte) 0x89;
        big[1] = 'P';
        big[2] = 'N';
        big[3] = 'G';
        assertThatThrownBy(() -> storage.store(big, MediaKind.IMAGE))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("file_too_large"));
    }

    @Test
    void storesGeneratedImage() {
        StoredFile stored = storage.store(DemoMedia.cover(64, 10, 200, 1), MediaKind.IMAGE);
        assertThat(stored.contentType()).isEqualTo("image/png");
        assertThat(stored.path()).startsWith("images/");
    }

    @Test
    void blocksPathTraversal() {
        assertThatThrownBy(() -> storage.load("../outside.txt"))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("invalid_path"));
        assertThatThrownBy(() -> storage.load("audio/../../outside.txt")).isInstanceOf(ApiException.class);
    }

    @Test
    void loadOfMissingFileIsNotFoundAndDeleteIsForgiving() {
        assertThatThrownBy(() -> storage.load("audio/missing.mp3"))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("not_found"));
        storage.delete("audio/missing.mp3");
        storage.delete(null);
        storage.delete("../escape");
    }

    @Test
    void deleteRemovesFile() {
        StoredFile stored = storage.store(wav(), MediaKind.AUDIO);
        storage.delete(stored.path());
        assertThat(Files.exists(root.resolve(stored.path()))).isFalse();
    }
}
