package com.company.application.equipment;

import java.math.BigDecimal;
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
@Table(name = "warehouse_equipment_orders")
public class WarehouseEquipmentOrder {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "equipment_id", nullable = false)
    private UUID equipmentId;

    @Column(name = "schedule_id")
    private UUID scheduleId;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_type", nullable = false, length = 32)
    private EquipmentOrderType orderType = EquipmentOrderType.REQUEST;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private EquipmentOrderStatus status = EquipmentOrderStatus.REQUESTED;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private EquipmentPriority priority = EquipmentPriority.NORMAL;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String description = "";

    @Column(nullable = false)
    private boolean immobilize = false;

    @Column(name = "was_immobilized", nullable = false)
    private boolean wasImmobilized = false;

    @Column(name = "labor_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal laborCost = BigDecimal.ZERO;

    @Column(name = "parts_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal partsCost = BigDecimal.ZERO;

    @Column(name = "other_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal otherCost = BigDecimal.ZERO;

    @Column(name = "total_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal totalCost = BigDecimal.ZERO;

    @Column(nullable = false, length = 8)
    private String currency = "MAD";

    @Column(name = "hour_meter_at_service", precision = 12, scale = 1)
    private BigDecimal hourMeterAtService;

    @Column(name = "vendor_name", nullable = false, length = 200)
    private String vendorName = "";

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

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
        if (requestedAt == null) {
            requestedAt = now;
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
    public UUID getEquipmentId() { return equipmentId; }
    public void setEquipmentId(UUID equipmentId) { this.equipmentId = equipmentId; }
    public UUID getScheduleId() { return scheduleId; }
    public void setScheduleId(UUID scheduleId) { this.scheduleId = scheduleId; }
    public EquipmentOrderType getOrderType() { return orderType; }
    public void setOrderType(EquipmentOrderType orderType) { this.orderType = orderType; }
    public EquipmentOrderStatus getStatus() { return status; }
    public void setStatus(EquipmentOrderStatus status) { this.status = status; }
    public EquipmentPriority getPriority() { return priority; }
    public void setPriority(EquipmentPriority priority) { this.priority = priority; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public boolean isImmobilize() { return immobilize; }
    public void setImmobilize(boolean immobilize) { this.immobilize = immobilize; }
    public boolean isWasImmobilized() { return wasImmobilized; }
    public void setWasImmobilized(boolean wasImmobilized) { this.wasImmobilized = wasImmobilized; }
    public BigDecimal getLaborCost() { return laborCost; }
    public void setLaborCost(BigDecimal laborCost) { this.laborCost = laborCost; }
    public BigDecimal getPartsCost() { return partsCost; }
    public void setPartsCost(BigDecimal partsCost) { this.partsCost = partsCost; }
    public BigDecimal getOtherCost() { return otherCost; }
    public void setOtherCost(BigDecimal otherCost) { this.otherCost = otherCost; }
    public BigDecimal getTotalCost() { return totalCost; }
    public void setTotalCost(BigDecimal totalCost) { this.totalCost = totalCost; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public BigDecimal getHourMeterAtService() { return hourMeterAtService; }
    public void setHourMeterAtService(BigDecimal hourMeterAtService) { this.hourMeterAtService = hourMeterAtService; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public Instant getRequestedAt() { return requestedAt; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}