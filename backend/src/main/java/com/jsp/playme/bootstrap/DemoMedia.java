package com.jsp.playme.bootstrap;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Random;

import javax.imageio.ImageIO;

/**
 * Generates original synthetic audio (short arpeggio loops) and abstract cover art for demo data, so the
 * app is playable out of the box without shipping copyrighted media. Pure JDK; no native dependencies.
 */
public final class DemoMedia {

    public static final int SAMPLE_RATE = 16_000;

    private static final double TWO_PI = Math.PI * 2;

    private DemoMedia() {
    }

    /** Mono 16-bit PCM WAV containing a generated arpeggio over a soft pad. */
    public static byte[] wav(long seed, double rootHz, int[] scale, int bpm, int seconds) {
        int total = SAMPLE_RATE * seconds;
        double[] buffer = new double[total];
        Random random = new Random(seed);
        double stepSeconds = 60.0 / bpm / 2.0;
        int stepSamples = (int) (stepSeconds * SAMPLE_RATE);

        for (int step = 0; (long) step * stepSamples < total; step++) {
            int degree = scale[random.nextInt(scale.length)];
            if (step % 8 == 0) {
                degree -= 12; // drop an octave on the downbeat
            }
            double frequency = rootHz * Math.pow(2.0, degree / 12.0);
            int start = step * stepSamples;
            int length = Math.min(stepSamples * 2, total - start);
            for (int i = 0; i < length; i++) {
                double t = i / (double) SAMPLE_RATE;
                double attack = Math.min(1.0, i / 80.0);
                double envelope = attack * Math.exp(-3.2 * t / stepSeconds);
                double wave = Math.sin(TWO_PI * frequency * t)
                        + 0.30 * Math.sin(TWO_PI * frequency * 2 * t)
                        + 0.12 * Math.sin(TWO_PI * frequency * 3 * t);
                buffer[start + i] += wave * envelope * 0.35;
            }
        }
        for (int i = 0; i < total; i++) {
            double t = i / (double) SAMPLE_RATE;
            double tremolo = 0.85 + 0.15 * Math.sin(TWO_PI * 0.25 * t);
            buffer[i] += 0.12 * tremolo * (Math.sin(TWO_PI * (rootHz / 2) * t)
                    + 0.7 * Math.sin(TWO_PI * (rootHz * 0.75) * t));
        }

        double peak = 0.0001;
        for (double v : buffer) {
            peak = Math.max(peak, Math.abs(v));
        }
        double gain = 0.8 / peak;
        int fadeIn = SAMPLE_RATE / 20;
        int fadeOut = SAMPLE_RATE * 3 / 2;

        ByteBuffer pcm = ByteBuffer.allocate(total * 2).order(ByteOrder.LITTLE_ENDIAN);
        for (int i = 0; i < total; i++) {
            double v = buffer[i] * gain;
            if (i < fadeIn) {
                v *= i / (double) fadeIn;
            }
            if (i > total - fadeOut) {
                v *= (total - i) / (double) fadeOut;
            }
            pcm.putShort((short) Math.round(Math.max(-1.0, Math.min(1.0, v)) * Short.MAX_VALUE));
        }
        return withWavHeader(pcm.array());
    }

    private static byte[] withWavHeader(byte[] pcm) {
        ByteBuffer out = ByteBuffer.allocate(44 + pcm.length).order(ByteOrder.LITTLE_ENDIAN);
        out.put(new byte[] { 'R', 'I', 'F', 'F' });
        out.putInt(36 + pcm.length);
        out.put(new byte[] { 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ' });
        out.putInt(16);
        out.putShort((short) 1); // PCM
        out.putShort((short) 1); // mono
        out.putInt(SAMPLE_RATE);
        out.putInt(SAMPLE_RATE * 2); // byte rate
        out.putShort((short) 2); // block align
        out.putShort((short) 16); // bits per sample
        out.put(new byte[] { 'd', 'a', 't', 'a' });
        out.putInt(pcm.length);
        out.put(pcm);
        return out.array();
    }

    /** Square PNG: diagonal two-colour gradient with a ring and a centre disc. */
    public static byte[] cover(int size, int hueA, int hueB, int variant) {
        BufferedImage image = new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB);
        Color a = Color.getHSBColor(hueA / 360f, 0.70f, 0.90f);
        Color b = Color.getHSBColor(hueB / 360f, 0.80f, 0.45f);
        double cx = size * (0.5 + 0.12 * Math.cos(variant));
        double cy = size * (0.5 + 0.12 * Math.sin(variant));
        double ringRadius = size * (0.26 + 0.03 * (variant % 3));
        double ringWidth = size * 0.022;
        double discRadius = size * 0.085;
        for (int y = 0; y < size; y++) {
            for (int x = 0; x < size; x++) {
                double t = (x + y) / (2.0 * size);
                double r = a.getRed() + (b.getRed() - a.getRed()) * t;
                double g = a.getGreen() + (b.getGreen() - a.getGreen()) * t;
                double bl = a.getBlue() + (b.getBlue() - a.getBlue()) * t;
                double distance = Math.hypot(x - cx, y - cy);
                if (Math.abs(distance - ringRadius) < ringWidth) {
                    r = r * 0.4 + 255 * 0.6;
                    g = g * 0.4 + 255 * 0.6;
                    bl = bl * 0.4 + 255 * 0.6;
                } else if (distance < discRadius) {
                    r *= 0.35;
                    g *= 0.35;
                    bl *= 0.35;
                }
                image.setRGB(x, y, new Color(clamp(r), clamp(g), clamp(bl)).getRGB());
            }
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            ImageIO.write(image, "png", out);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out.toByteArray();
    }

    private static int clamp(double v) {
        return (int) Math.max(0, Math.min(255, Math.round(v)));
    }
}
