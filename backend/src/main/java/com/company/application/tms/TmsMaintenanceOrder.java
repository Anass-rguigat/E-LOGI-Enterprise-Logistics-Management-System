package com.company.application.tms;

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
@Table(name = "tms_maintenance_orders")
public class TmsMaintenanceOrder {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "vehicle_id", nullable = false)
    private UUID vehicleId;

    @Column(name = "schedule_id")
    private UUID scheduleId;

    @Column(name = "requested_by_driver_id")
    private UUID requestedByDriverId;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_type", nullable = false, length = 32)
    private TmsMaintOrderType orderType = TmsMaintOrderType.REQUEST;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsMaintOrderStatus status = TmsMaintOrderStatus.REQUESTED;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TmsPriority priority = TmsPriority.NORMAL;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String description = "";

    @Column(name = "immobilize_vehicle", nullable = false)
    private boolean immobilizeVehicle = false;

    @Column(name = "vehicle_was_immobilized", nullable = false)
    private boolean vehicleWasImmobilized = false;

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

    @Column(name = "odometer_at_service", precision = 12, scale = 1)
    private BigDecimal odometerAtService;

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
        if (id == null) id = UUID.randomUUID();
        if (requestedAt == null) requestedAt = now;
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOrganisationId() { return organisationId; }
    public void setOrganisationId(UUID organisationId) { this.organisationId = organisationId; }
    public String getNumber() { return number; }
    public void setNumber(String number) { this.number = number; }
    public UUID getVehicleId() { return vehicleId; }
    public void setVehicleId(UUID vehicleId) { this.vehicleId = vehicleId; }
    public UUID getScheduleId() { return scheduleId; }
    public void setScheduleId(UUID scheduleId) { this.scheduleId = scheduleId; }
    public UUID getRequestedByDriverId() { return requestedByDriverId; }
    public void setRequestedByDriverId(UUID requestedByDriverId) { this.requestedByDriverId = requestedByDriverId; }
    public TmsMaintOrderType getOrderType() { return orderType; }
    public void setOrderType(TmsMaintOrderType orderType) { this.orderType = orderType; }
    public TmsMaintOrderStatus getStatus() { return status; }
    public void setStatus(TmsMaintOrderStatus status) { this.status = status; }
    public TmsPriority getPriority() { return priority; }
    public void setPriority(TmsPriority priority) { this.priority = priority; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public boolean isImmobilizeVehicle() { return immobilizeVehicle; }
    public void setImmobilizeVehicle(boolean immobilizeVehicle) { this.immobilizeVehicle = immobilizeVehicle; }
    public boolean isVehicleWasImmobilized() { return vehicleWasImmobilized; }
    public void setVehicleWasImmobilized(boolean vehicleWasImmobilized) {
        this.vehicleWasImmobilized = vehicleWasImmobilized;
    }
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
    public BigDecimal getOdometerAtService() { return odometerAtService; }
    public void setOdometerAtService(BigDecimal odometerAtService) { this.odometerAtService = odometerAtService; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public Instant getRequestedAt() { return requestedAt; }
    public void setRequestedAt(Instant requestedAt) { this.requestedAt = requestedAt; }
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
