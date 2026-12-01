package com.company.application.hr.web;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import com.company.application.hr.DocumentType;

public record DocumentTypeResponse(
        UUID id,
        String code,
        String name,
        String description,
        boolean required,
        Long maxSizeBytes,
        List<String> allowedContentTypes,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static DocumentTypeResponse from(DocumentType t) {
        return new DocumentTypeResponse(
                t.getId(),
                t.getCode(),
                t.getName(),
                t.getDescription(),
                t.isRequired(),
                t.getMaxSizeBytes(),
                splitTypes(t.getAllowedContentTypes()),
                t.isActive(),
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }

    private static List<String> splitTypes(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
