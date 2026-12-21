package com.jsp.playme.storage;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

/** Abstraction over where media files live (local disk today; object storage later). */
public interface StorageService {

    /** Validates (size + magic bytes) and stores an uploaded file. */
    StoredFile store(MultipartFile file, MediaKind kind);

    /** Stores generated content (for example demo data). */
    StoredFile store(byte[] content, MediaKind kind);

    /** Loads a stored file; throws a 404 {@code ApiException} if it does not exist. */
    Resource load(String path);

    /** Deletes a stored file. Missing files and null paths are ignored. */
    void delete(String path);
}
