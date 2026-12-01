package com.company.application.equipment;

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
@Table(name = "warehouse_equipment_schedules")
public class WarehouseEquipmentSchedule {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "equipment_id", nullable = false)
    private UUID equipmentId;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "schedule_type", nullable = false, length = 32)
    private EquipmentScheduleType scheduleType = EquipmentScheduleType.PREVENTIVE;

    @Column(name = "interval_hours", precision = 12, scale = 1)
    private BigDecimal intervalHours;

    @Column(name = "interval_days")
    private Integer intervalDays;

    @Column(name = "last_done_at")
    private LocalDate lastDoneAt;

    @Column(name = "last_done_hours", precision = 12, scale = 1)
    private BigDecimal lastDoneHours;

    @Column(name = "next_due_at")
    private LocalDate nextDueAt;

    @Column(name = "next_due_hours", precision = 12, scale = 1)
    private BigDecimal nextDueHours;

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
    public UUID getEquipmentId() { return equipmentId; }
    public void setEquipmentId(UUID equipmentId) { this.equipmentId = equipmentId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public EquipmentScheduleType getScheduleType() { return scheduleType; }
    public void setScheduleType(EquipmentScheduleType scheduleType) { this.scheduleType = scheduleType; }
    public BigDecimal getIntervalHours() { return intervalHours; }
    public void setIntervalHours(BigDecimal intervalHours) { this.intervalHours = intervalHours; }
    public Integer getIntervalDays() { return intervalDays; }
    public void setIntervalDays(Integer intervalDays) { this.intervalDays = intervalDays; }
    public LocalDate getLastDoneAt() { return lastDoneAt; }
    public void setLastDoneAt(LocalDate lastDoneAt) { this.lastDoneAt = lastDoneAt; }
    public BigDecimal getLastDoneHours() { return lastDoneHours; }
    public void setLastDoneHours(BigDecimal lastDoneHours) { this.lastDoneHours = lastDoneHours; }
    public LocalDate getNextDueAt() { return nextDueAt; }
    public void setNextDueAt(LocalDate nextDueAt) { this.nextDueAt = nextDueAt; }
    public BigDecimal getNextDueHours() { return nextDueHours; }
    public void setNextDueHours(BigDecimal nextDueHours) { this.nextDueHours = nextDueHours; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}