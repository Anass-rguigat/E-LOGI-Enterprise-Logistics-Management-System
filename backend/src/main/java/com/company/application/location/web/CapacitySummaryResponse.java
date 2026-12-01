package com.company.application.location.web;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import com.company.application.location.LocationCommands.CapacityAlert;
import com.company.application.location.LocationCommands.CapacitySummary;

public record CapacitySummaryResponse(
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
        BigDecimal volumeUtilizationPct,
        BigDecimal liveVolumeUtilizationPct,
        List<CapacityAlertResponse> alerts
) {
    public static CapacitySummaryResponse from(CapacitySummary s) {
        return new CapacitySummaryResponse(
                s.warehouseId(),
                s.warehouseAreaSqm(),
                s.warehouseCapacityM3(),
                s.locationCount(),
                s.locationsWithVolumeCap(),
                s.locationsWithWeightCap(),
                s.locationsWithQtyCap(),
                s.configuredVolumeM3(),
                s.configuredWeightKg(),
                s.configuredQty(),
                s.usedVolumeM3(),
                s.usedWeightKg(),
                s.usedQty(),
                s.configuredVolumeUtilizationPct(),
                s.liveVolumeUtilizationPct(),
                s.alerts().stream().map(CapacityAlertResponse::from).toList()
        );
    }

    public record CapacityAlertResponse(
            String severity,
            String code,
            String message
    ) {
        public static CapacityAlertResponse from(CapacityAlert a) {
            return new CapacityAlertResponse(a.severity(), a.code(), a.message());
        }
    }
}
