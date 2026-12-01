package com.company.application.location.web;

import java.util.UUID;

import com.company.application.location.LocationCommands.StructureSummary;

public record StructureSummaryResponse(
        UUID warehouseId,
        long zones,
        long areas,
        long aisles,
        long racks,
        long shelves,
        long locations
) {
    public static StructureSummaryResponse from(StructureSummary s) {
        return new StructureSummaryResponse(
                s.warehouseId(),
                s.zones(),
                s.areas(),
                s.aisles(),
                s.racks(),
                s.shelves(),
                s.locations());
    }
}
