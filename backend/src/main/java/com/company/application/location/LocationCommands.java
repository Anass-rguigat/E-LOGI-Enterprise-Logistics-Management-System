package com.company.application.location;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public final class LocationCommands {

    private LocationCommands() {
    }

    public record UpsertZoneCommand(
            String code,
            String name,
            ZoneType zoneType,
            Boolean active,
            BigDecimal mapX,
            BigDecimal mapY,
            BigDecimal mapW,
            BigDecimal mapH,
            String notes
    ) {
    }

    public record UpsertAreaCommand(
            String code,
            String name,
            Boolean active,
            String notes
    ) {
    }

    public record UpsertAisleCommand(
            String code,
            String name,
            Boolean active,
            String notes
    ) {
    }

    public record UpsertRackCommand(
            String code,
            String name,
            Boolean active,
            String notes
    ) {
    }

    public record UpsertShelfCommand(
            String code,
            String name,
            Integer levelNo,
            Boolean active,
            String notes
    ) {
    }

    public record UpsertLocationCommand(
            String code,
            String name,
            LocationType locationType,
            LocationStatus status,
            BigDecimal maxWeightKg,
            BigDecimal maxVolumeM3,
            Integer maxQty,
            String notes
    ) {
    }

    public record AdjustOccupancyCommand(
            BigDecimal weightKg,
            BigDecimal volumeM3,
            Integer qty,
            boolean absolute
    ) {
    }

    public record StructureSummary(
            UUID warehouseId,
            long zones,
            long areas,
            long aisles,
            long racks,
            long shelves,
            long locations
    ) {
    }

    public record CapacityAlert(
            String severity,
            String code,
            String message
    ) {
    }

    public record CapacitySummary(
            UUID warehouseId,
            BigDecimal warehouseAreaSqm,
            BigDecimal warehouseCapacityM3,
            long locationCount,
            long locationsWithVolumeCap,
            long locationsWithWeightCap,
            long locationsWithQtyCap,
            BigDecimal configuredVolumeM3,
            BigDecimal configuredWeightKg,
            long configuredQty,
            BigDecimal usedVolumeM3,
            BigDecimal usedWeightKg,
            long usedQty,
            BigDecimal configuredVolumeUtilizationPct,
            BigDecimal liveVolumeUtilizationPct,
            List<CapacityAlert> alerts
    ) {
    }

    public record StructureLayout(
            UUID warehouseId,
            List<LayoutZone> zones
    ) {
    }

    public record LayoutZone(
            UUID id,
            String code,
            String name,
            ZoneType zoneType,
            boolean active,
            BigDecimal mapX,
            BigDecimal mapY,
            BigDecimal mapW,
            BigDecimal mapH,
            long areaCount,
            long aisleCount,
            long rackCount,
            long shelfCount,
            long locationCount,
            List<LayoutArea> areas
    ) {
    }

    public record LayoutArea(
            UUID id,
            String code,
            String name,
            boolean active,
            long aisleCount,
            long rackCount,
            long shelfCount,
            long locationCount,
            List<LayoutAisle> aisles
    ) {
    }

    public record LayoutAisle(
            UUID id,
            String code,
            String name,
            boolean active,
            long rackCount,
            long shelfCount,
            long locationCount,
            List<LayoutRack> racks
    ) {
    }

    public record LayoutRack(
            UUID id,
            String code,
            String name,
            boolean active,
            long shelfCount,
            long locationCount
    ) {
    }
}
