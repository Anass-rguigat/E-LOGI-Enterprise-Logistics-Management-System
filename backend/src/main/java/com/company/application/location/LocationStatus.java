package com.company.application.location;

public enum LocationStatus {
    ACTIVE,
    INACTIVE,
    BLOCKED,
    /** Quarantine / damaged hold — blocks occupancy until released. */
    HOLD
}
