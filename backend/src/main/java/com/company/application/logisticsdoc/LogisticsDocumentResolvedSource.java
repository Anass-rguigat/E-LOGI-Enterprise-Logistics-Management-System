package com.company.application.logisticsdoc;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record LogisticsDocumentResolvedSource(
        UUID organisationId,
        UUID warehouseId,
        String title,
        String sourceNumber,
        Map<String, Object> metadata,
        LinkedHashMap<String, String> headerFields,
        List<String> lineHeaders,
        List<List<String>> lines,
        boolean includeSignatureBlock
) {
    public LogisticsDocumentResolvedSource {
        if (metadata == null) {
            metadata = Map.of();
        }
        if (headerFields == null) {
            headerFields = new LinkedHashMap<>();
        }
        if (lineHeaders == null) {
            lineHeaders = List.of();
        }
        if (lines == null) {
            lines = List.of();
        }
    }
}