package com.jsp.playme.storage;

public enum MediaKind {
    AUDIO("audio"),
    IMAGE("images");

    private final String directory;

    MediaKind(String directory) {
        this.directory = directory;
    }

    public String directory() {
        return directory;
    }
}
