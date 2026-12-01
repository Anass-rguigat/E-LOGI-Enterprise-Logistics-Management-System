package com.company.application.files.web;

import java.time.Instant;
import java.util.UUID;

import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;

public record FileResponse(
        UUID id,
        String url,
        String originalFilename,
        String contentType,
        long sizeBytes,
        Instant createdAt
) {
    public static FileResponse from(StoredFile file) {
        return new FileResponse(
                file.getId(),
                FileStorageService.publicUrl(file.getId()),
                file.getOriginalFilename(),
                file.getContentType(),
                file.getSizeBytes(),
                file.getCreatedAt()
        );
    }
}
