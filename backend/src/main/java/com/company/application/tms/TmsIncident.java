package com.company.application.tms;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "tms_incidents")
public class TmsIncident {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "trip_id")
    private UUID tripId;

    @Column(name = "shipment_id")
    private UUID shipmentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsIncidentCategory category = TmsIncidentCategory.OTHER;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsIncidentSeverity severity = TmsIncidentSeverity.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsIncidentStatus status = TmsIncidentStatus.OPEN;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String description = "";

    @Column(name = "location_note", nullable = false, length = 200)
    private String locationNote = "";

    @Column(name = "reported_by_user_id")
    private UUID reportedByUserId;

    @Column(name = "assignee_employee_id")
    private UUID assigneeEmployeeId;

    @Column(name = "escalated_at")
    private Instant escalatedAt;

    @Column(name = "escalated_by_user_id")
    private UUID escalatedByUserId;

    @Column(name = "escalate_reason", nullable = false, columnDefinition = "text")
    private String escalateReason = "";

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "resolved_by_user_id")
    private UUID resolvedByUserId;

    @Column(name = "resolution_notes", nullable = false, columnDefinition = "text")
    private String resolutionNotes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOrganisationId() { return organisationId; }
    public void setOrganisationId(UUID organisationId) { this.organisationId = organisationId; }
    public String getNumber() { return number; }
    public void setNumber(String number) { this.number = number; }
    public UUID getTripId() { return tripId; }
    public void setTripId(UUID tripId) { this.tripId = tripId; }
    public UUID getShipmentId() { return shipmentId; }
    public void setShipmentId(UUID shipmentId) { this.shipmentId = shipmentId; }
    public TmsIncidentCategory getCategory() { return category; }
    public void setCategory(TmsIncidentCategory category) { this.category = category; }
    public TmsIncidentSeverity getSeverity() { return severity; }
    public void setSeverity(TmsIncidentSeverity severity) { this.severity = severity; }
    public TmsIncidentStatus getStatus() { return status; }
    public void setStatus(TmsIncidentStatus status) { this.status = status; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getLocationNote() { return locationNote; }
    public void setLocationNote(String locationNote) { this.locationNote = locationNote; }
    public UUID getReportedByUserId() { return reportedByUserId; }
    public void setReportedByUserId(UUID reportedByUserId) { this.reportedByUserId = reportedByUserId; }
    public UUID getAssigneeEmployeeId() { return assigneeEmployeeId; }
    public void setAssigneeEmployeeId(UUID assigneeEmployeeId) { this.assigneeEmployeeId = assigneeEmployeeId; }
    public Instant getEscalatedAt() { return escalatedAt; }
    public void setEscalatedAt(Instant escalatedAt) { this.escalatedAt = escalatedAt; }
    public UUID getEscalatedByUserId() { return escalatedByUserId; }
    public void setEscalatedByUserId(UUID escalatedByUserId) { this.escalatedByUserId = escalatedByUserId; }
    public String getEscalateReason() { return escalateReason; }
    public void setEscalateReason(String escalateReason) { this.escalateReason = escalateReason; }
    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
    public UUID getResolvedByUserId() { return resolvedByUserId; }
    public void setResolvedByUserId(UUID resolvedByUserId) { this.resolvedByUserId = resolvedByUserId; }
    public String getResolutionNotes() { return resolutionNotes; }
    public void setResolutionNotes(String resolutionNotes) { this.resolutionNotes = resolutionNotes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}