package com.company.application.logistics;

import java.time.Instant;
import java.util.UUID;

public record LogisticsHistoryRow(
        UUID eventId,
        UUID requestId,
        String requestNumber,
        String requestTitle,
        LogisticsRequestStatus requestStatus,
        UUID warehouseId,
        String eventType,
        String message,
        UUID actorUserId,
        Instant createdAt
) {
}
