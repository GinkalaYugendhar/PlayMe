package com.jsp.playme.storage;

/** Result of storing a media file. {@code path} is relative to the storage root. */
public record StoredFile(String path, String contentType, long size) {
}
