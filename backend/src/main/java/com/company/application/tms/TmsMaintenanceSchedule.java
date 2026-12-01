package com.company.application.tms;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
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
@Table(name = "tms_maintenance_schedules")
public class TmsMaintenanceSchedule {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "vehicle_id", nullable = false)
    private UUID vehicleId;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "schedule_type", nullable = false, length = 32)
    private TmsMaintScheduleType scheduleType = TmsMaintScheduleType.PREVENTIVE;

    @Column(name = "interval_km", precision = 12, scale = 1)
    private BigDecimal intervalKm;

    @Column(name = "interval_days")
    private Integer intervalDays;

    @Column(name = "last_done_at")
    private LocalDate lastDoneAt;

    @Column(name = "last_done_odometer_km", precision = 12, scale = 1)
    private BigDecimal lastDoneOdometerKm;

    @Column(name = "next_due_at")
    private LocalDate nextDueAt;

    @Column(name = "next_due_odometer_km", precision = 12, scale = 1)
    private BigDecimal nextDueOdometerKm;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOrganisationId() { return organisationId; }
    public void setOrganisationId(UUID organisationId) { this.organisationId = organisationId; }
    public UUID getVehicleId() { return vehicleId; }
    public void setVehicleId(UUID vehicleId) { this.vehicleId = vehicleId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public TmsMaintScheduleType getScheduleType() { return scheduleType; }
    public void setScheduleType(TmsMaintScheduleType scheduleType) { this.scheduleType = scheduleType; }
    public BigDecimal getIntervalKm() { return intervalKm; }
    public void setIntervalKm(BigDecimal intervalKm) { this.intervalKm = intervalKm; }
    public Integer getIntervalDays() { return intervalDays; }
    public void setIntervalDays(Integer intervalDays) { this.intervalDays = intervalDays; }
    public LocalDate getLastDoneAt() { return lastDoneAt; }
    public void setLastDoneAt(LocalDate lastDoneAt) { this.lastDoneAt = lastDoneAt; }
    public BigDecimal getLastDoneOdometerKm() { return lastDoneOdometerKm; }
    public void setLastDoneOdometerKm(BigDecimal lastDoneOdometerKm) { this.lastDoneOdometerKm = lastDoneOdometerKm; }
    public LocalDate getNextDueAt() { return nextDueAt; }
    public void setNextDueAt(LocalDate nextDueAt) { this.nextDueAt = nextDueAt; }
    public BigDecimal getNextDueOdometerKm() { return nextDueOdometerKm; }
    public void setNextDueOdometerKm(BigDecimal nextDueOdometerKm) { this.nextDueOdometerKm = nextDueOdometerKm; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
