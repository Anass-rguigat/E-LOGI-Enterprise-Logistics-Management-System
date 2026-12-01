package com.company.application.tms;

public enum TmsGpsProvider {
    NONE,
    /** Driver phone / in-app live location (Uber-style). */
    MOBILE,
    GENERIC,
    TRACCAR,
    FLEETCOMPLETE,
    OTHER
}
