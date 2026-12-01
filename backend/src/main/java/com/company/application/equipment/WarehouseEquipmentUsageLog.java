package com.company.application.equipment;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "warehouse_equipment_usage_logs")
public class WarehouseEquipmentUsageLog {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "equipment_id", nullable = false)
    private UUID equipmentId;

    @Column(name = "employee_id")
    private UUID employeeId;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "hour_meter_start", precision = 12, scale = 1)
    private BigDecimal hourMeterStart;

    @Column(name = "hour_meter_end", precision = 12, scale = 1)
    private BigDecimal hourMeterEnd;

    @Column(name = "hours_used", precision = 12, scale = 2)
    private BigDecimal hoursUsed;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (startedAt == null) {
            startedAt = now;
        }
        if (createdAt == null) {
            createdAt = now;
        }
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOrganisationId() { return organisationId; }
    public void setOrganisationId(UUID organisationId) { this.organisationId = organisationId; }
    public UUID getEquipmentId() { return equipmentId; }
    public void setEquipmentId(UUID equipmentId) { this.equipmentId = equipmentId; }
    public UUID getEmployeeId() { return employeeId; }
    public void setEmployeeId(UUID employeeId) { this.employeeId = employeeId; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }
    public BigDecimal getHourMeterStart() { return hourMeterStart; }
    public void setHourMeterStart(BigDecimal hourMeterStart) { this.hourMeterStart = hourMeterStart; }
    public BigDecimal getHourMeterEnd() { return hourMeterEnd; }
    public void setHourMeterEnd(BigDecimal hourMeterEnd) { this.hourMeterEnd = hourMeterEnd; }
    public BigDecimal getHoursUsed() { return hoursUsed; }
    public void setHoursUsed(BigDecimal hoursUsed) { this.hoursUsed = hoursUsed; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
}