package com.jsp.playme.storage;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

class MediaSnifferTest {

    private static byte[] bytes(String ascii) {
        return ascii.getBytes(StandardCharsets.ISO_8859_1);
    }

    @Test
    void detectsMp3WithId3Tag() {
        assertThat(MediaSniffer.audio(bytes("ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0000")))
                .hasValueSatisfying(d -> assertThat(d.contentType()).isEqualTo("audio/mpeg"));
    }

    @Test
    void detectsMp3FrameSync() {
        byte[] head = { (byte) 0xFF, (byte) 0xFB, (byte) 0x90, 0x00 };
        assertThat(MediaSniffer.audio(head)).hasValueSatisfying(d -> assertThat(d.extension()).isEqualTo("mp3"));
    }

    @Test
    void detectsWavOggFlacAndM4a() {
        assertThat(MediaSniffer.audio(bytes("RIFF\u0000\u0000\u0000\u0000WAVEfmt "))).isPresent();
        assertThat(MediaSniffer.audio(bytes("OggS\u0000\u0002\u0000\u0000"))).isPresent();
        assertThat(MediaSniffer.audio(bytes("fLaC\u0000\u0000\u0000\"")))
                .hasValueSatisfying(d -> assertThat(d.contentType()).isEqualTo("audio/flac"));
        assertThat(MediaSniffer.audio(bytes("\u0000\u0000\u0000\u0020ftypM4A ")))
                .hasValueSatisfying(d -> assertThat(d.contentType()).isEqualTo("audio/mp4"));
    }

    @Test
    void rejectsNonAudio() {
        assertThat(MediaSniffer.audio(bytes("hello, this is just text"))).isEmpty();
        assertThat(MediaSniffer.audio(bytes("<?php echo 1; ?>"))).isEmpty();
        assertThat(MediaSniffer.audio(new byte[0])).isEmpty();
        assertThat(MediaSniffer.audio(null)).isEmpty();
    }

    @Test
    void detectsImages() {
        assertThat(MediaSniffer.image(new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0 }))
                .hasValueSatisfying(d -> assertThat(d.contentType()).isEqualTo("image/jpeg"));
        assertThat(MediaSniffer.image(new byte[] { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A }))
                .hasValueSatisfying(d -> assertThat(d.extension()).isEqualTo("png"));
        assertThat(MediaSniffer.image(bytes("GIF89a\u0001\u0000"))).isPresent();
        assertThat(MediaSniffer.image(bytes("RIFF\u0000\u0000\u0000\u0000WEBPVP8 "))).isPresent();
    }

    @Test
    void rejectsScriptsDisguisedAsImages() {
        assertThat(MediaSniffer.image(bytes("<svg onload=alert(1)>"))).isEmpty();
        assertThat(MediaSniffer.image(bytes("<script>alert(1)</script>"))).isEmpty();
    }

    @Test
    void wavIsNotAnImageAndPngIsNotAudio() {
        assertThat(MediaSniffer.image(bytes("RIFF\u0000\u0000\u0000\u0000WAVEfmt "))).isEmpty();
        assertThat(MediaSniffer.audio(new byte[] { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A })).isEmpty();
    }
}
