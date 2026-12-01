package com.company.application.logistics;

public final class LogisticsRequestEventType {

    public static final String CREATED = "CREATED";
    public static final String VALIDATED = "VALIDATED";
    public static final String APPROVED = "APPROVED";
    public static final String TASKS_SPAWNED = "TASKS_SPAWNED";
    public static final String ASSIGNED = "ASSIGNED";
    public static final String IN_PROGRESS = "IN_PROGRESS";
    public static final String AWAITING_VALIDATION = "AWAITING_VALIDATION";
    public static final String EXECUTION_VALIDATED = "EXECUTION_VALIDATED";
    public static final String COMPLETED = "COMPLETED";
    public static final String CANCELLED = "CANCELLED";
    public static final String INCIDENT_REPORTED = "INCIDENT_REPORTED";
    public static final String INCIDENT_ASSIGNED = "INCIDENT_ASSIGNED";
    public static final String INCIDENT_ESCALATED = "INCIDENT_ESCALATED";
    public static final String INCIDENT_RESOLVED = "INCIDENT_RESOLVED";
    public static final String RESCHEDULED = "RESCHEDULED";
    public static final String STOCK_POSTED = "STOCK_POSTED";
    public static final String DELAY_NOTIFIED = "DELAY_NOTIFIED";
    public static final String SCHEDULED_SPAWN_PENDING = "SCHEDULED_SPAWN_PENDING";

    private LogisticsRequestEventType() {
    }
}
