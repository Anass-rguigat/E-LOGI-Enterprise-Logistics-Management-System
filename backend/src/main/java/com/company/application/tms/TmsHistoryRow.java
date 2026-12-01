package com.company.application.tms;

import java.time.Instant;
import java.util.UUID;

public record TmsHistoryRow(
        UUID eventId,
        UUID tripId,
        String tripNumber,
        String tripTitle,
        TmsTripStatus tripStatus,
        UUID organisationId,
        String eventType,
        String message,
        UUID actorUserId,
        Instant createdAt
) {
}