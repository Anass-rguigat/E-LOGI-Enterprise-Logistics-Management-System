package com.company.application.tms;

public final class TmsTripEventType {

    private TmsTripEventType() {
    }

    public static final String CREATED = "CREATED";
    public static final String SCHEDULED = "SCHEDULED";
    public static final String ASSIGNED = "ASSIGNED";
    public static final String STATUS_CHANGED = "STATUS_CHANGED";
    public static final String STOP_UPDATED = "STOP_UPDATED";
    public static final String SHIPMENT_ADDED = "SHIPMENT_ADDED";
    public static final String SHIPMENT_REMOVED = "SHIPMENT_REMOVED";
    public static final String DELIVERY_CONFIRMED = "DELIVERY_CONFIRMED";
    public static final String DELIVERY_FAILED = "DELIVERY_FAILED";
    public static final String CANCELLED = "CANCELLED";
    public static final String INCIDENT = "INCIDENT";
    public static final String NOTE = "NOTE";
    public static final String LOADING_PLAN_CREATED = "LOADING_PLAN_CREATED";
    public static final String LOADING_STARTED = "LOADING_STARTED";
    public static final String LOADING_SCAN = "LOADING_SCAN";
    public static final String LOADING_VALIDATED = "LOADING_VALIDATED";
    public static final String DISPATCH_AUTHORIZED = "DISPATCH_AUTHORIZED";
    public static final String DEPARTED = "DEPARTED";
    public static final String ARRIVAL_CONFIRMED = "ARRIVAL_CONFIRMED";
    public static final String UNLOADED = "UNLOADED";
    public static final String RETURN_REPORTED = "RETURN_REPORTED";
    public static final String GPS_POSITION = "GPS_POSITION";
    public static final String GPS_SHARE_START = "GPS_SHARE_START";
    public static final String GPS_SHARE_STOP = "GPS_SHARE_STOP";
    public static final String GEOFENCE_ENTER = "GEOFENCE_ENTER";
    public static final String GEOFENCE_EXIT = "GEOFENCE_EXIT";
    public static final String DELAY_DETECTED = "DELAY_DETECTED";
    public static final String ETA_UPDATED = "ETA_UPDATED";
    public static final String PUBLIC_TOKEN_ISSUED = "PUBLIC_TOKEN_ISSUED";
}
