package com.company.application.location.web;

import java.math.BigDecimal;

public record OccupancyRequest(
        BigDecimal weightKg,
        BigDecimal volumeM3,
        Integer qty,
        /** When true, values replace current occupancy; otherwise they are deltas. */
        Boolean absolute
) {
}
