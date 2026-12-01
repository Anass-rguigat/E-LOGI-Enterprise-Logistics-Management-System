package com.company.application.location;

import java.util.EnumSet;
import java.util.Set;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;

/**
 * Operational rules for zone types and location types (structure-level WMS rules).
 */
public final class ZoneOpsRules {

    private ZoneOpsRules() {
    }

    public static Set<LocationType> allowedLocationTypes(ZoneType zoneType) {
        if (zoneType == null) {
            return EnumSet.allOf(LocationType.class);
        }
        return switch (zoneType) {
            case RECEIVING -> EnumSet.of(LocationType.STAGING, LocationType.FLOOR, LocationType.TRANSIT);
            case SHIPPING -> EnumSet.of(LocationType.STAGING, LocationType.FLOOR, LocationType.TRANSIT);
            case PACKING -> EnumSet.of(LocationType.STAGING, LocationType.FLOOR, LocationType.BIN);
            case PICKING -> EnumSet.of(LocationType.BIN, LocationType.PALLET, LocationType.FLOOR);
            case STORAGE, COLD, HAZMAT, OTHER ->
                    EnumSet.of(LocationType.BIN, LocationType.PALLET, LocationType.FLOOR, LocationType.STAGING);
            case STAGING, RETURNS ->
                    EnumSet.of(LocationType.STAGING, LocationType.FLOOR, LocationType.BIN, LocationType.TRANSIT);
            case DAMAGED -> EnumSet.of(LocationType.DAMAGED);
            case QUARANTINE -> EnumSet.of(LocationType.QUARANTINE);
            case TRANSIT -> EnumSet.of(LocationType.TRANSIT);
        };
    }

    public static LocationType defaultLocationType(ZoneType zoneType) {
        if (zoneType == null) {
            return LocationType.BIN;
        }
        return switch (zoneType) {
            case RECEIVING, SHIPPING, PACKING, STAGING, RETURNS -> LocationType.STAGING;
            case DAMAGED -> LocationType.DAMAGED;
            case QUARANTINE -> LocationType.QUARANTINE;
            case TRANSIT -> LocationType.TRANSIT;
            case PICKING, STORAGE, COLD, HAZMAT, OTHER -> LocationType.BIN;
        };
    }

    public static LocationStatus defaultLocationStatus(LocationType locationType) {
        if (locationType == LocationType.DAMAGED || locationType == LocationType.QUARANTINE) {
            return LocationStatus.HOLD;
        }
        return LocationStatus.ACTIVE;
    }

    public static void validateLocationInZone(ZoneType zoneType, LocationType locationType) {
        if (locationType == null) {
            return;
        }
        Set<LocationType> allowed = allowedLocationTypes(zoneType);
        if (!allowed.contains(locationType)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Location type " + locationType + " is not allowed in " + zoneType
                            + " zone. Allowed: " + allowed
            );
        }
    }

    public static void validateOccupancyAllowed(StorageLocation location) {
        LocationStatus status = location.getStatus();
        if (status == LocationStatus.INACTIVE || status == LocationStatus.BLOCKED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot change occupancy on " + status + " location"
            );
        }
        if (status == LocationStatus.HOLD) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Location is on HOLD (quarantine/damaged). Release it before putaway."
            );
        }
    }

    public static boolean isSpecialWorkflowType(LocationType type) {
        return type == LocationType.DAMAGED
                || type == LocationType.QUARANTINE
                || type == LocationType.TRANSIT;
    }
}
