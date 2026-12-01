package com.company.application.hr;

public record UpdateDocumentTypeCommand(
        String code,
        String name,
        String description,
        Boolean required,
        Long maxSizeBytes,
        String allowedContentTypes,
        Boolean active
) {
}
