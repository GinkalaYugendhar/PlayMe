package com.jsp.playme.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.jsp.playme.storage.MediaSniffer;

class DemoMediaTest {

    @Test
    void wavHasCorrectSizeAndIsRecognisedAsAudio() {
        int seconds = 3;
        byte[] wav = DemoMedia.wav(7, 220.0, new int[] { 0, 3, 7, 10 }, 90, seconds);
        assertThat(wav.length).isEqualTo(44 + DemoMedia.SAMPLE_RATE * seconds * 2);
        assertThat(MediaSniffer.audio(wav)).hasValueSatisfying(d -> assertThat(d.contentType()).isEqualTo("audio/wav"));
    }

    @Test
    void wavGenerationIsDeterministic() {
        byte[] a = DemoMedia.wav(5, 196.0, new int[] { 0, 4, 7 }, 100, 1);
        byte[] b = DemoMedia.wav(5, 196.0, new int[] { 0, 4, 7 }, 100, 1);
        byte[] c = DemoMedia.wav(6, 196.0, new int[] { 0, 4, 7 }, 100, 1);
        assertThat(a).isEqualTo(b);
        assertThat(a).isNotEqualTo(c);
    }

    @Test
    void coverIsAPng() {
        byte[] png = DemoMedia.cover(64, 30, 210, 2);
        assertThat(MediaSniffer.image(png)).hasValueSatisfying(d -> assertThat(d.contentType()).isEqualTo("image/png"));
    }
}
