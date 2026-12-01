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
@Table(name = "warehouse_equipment")
public class WarehouseEquipment {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "warehouse_id", nullable = false)
    private UUID warehouseId;

    @Column(nullable = false, length = 32)
    private String code;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "serial_number", nullable = false, length = 80)
    private String serialNumber = "";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private EquipmentCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private EquipmentStatus status = EquipmentStatus.AVAILABLE;

    @Column(nullable = false, length = 120)
    private String manufacturer = "";

    @Column(nullable = false, length = 120)
    private String model = "";

    @Column(name = "location_id")
    private UUID locationId;

    @Column(name = "location_label", nullable = false, length = 200)
    private String locationLabel = "";

    @Column(name = "assignee_employee_id")
    private UUID assigneeEmployeeId;

    @Column(name = "purchase_date")
    private LocalDate purchaseDate;

    @Column(name = "purchase_cost", precision = 14, scale = 2)
    private BigDecimal purchaseCost;

    @Column(nullable = false, length = 8)
    private String currency = "MAD";

    @Column(name = "hour_meter", nullable = false, precision = 12, scale = 1)
    private BigDecimal hourMeter = BigDecimal.ZERO;

    @Column(name = "last_inspection_at")
    private LocalDate lastInspectionAt;

    @Column(name = "next_inspection_at")
    private LocalDate nextInspectionAt;

    @Column(name = "planned_replacement_at")
    private LocalDate plannedReplacementAt;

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
    public UUID getWarehouseId() { return warehouseId; }
    public void setWarehouseId(UUID warehouseId) { this.warehouseId = warehouseId; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSerialNumber() { return serialNumber; }
    public void setSerialNumber(String serialNumber) { this.serialNumber = serialNumber; }
    public EquipmentCategory getCategory() { return category; }
    public void setCategory(EquipmentCategory category) { this.category = category; }
    public EquipmentStatus getStatus() { return status; }
    public void setStatus(EquipmentStatus status) { this.status = status; }
    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public UUID getLocationId() { return locationId; }
    public void setLocationId(UUID locationId) { this.locationId = locationId; }
    public String getLocationLabel() { return locationLabel; }
    public void setLocationLabel(String locationLabel) { this.locationLabel = locationLabel; }
    public UUID getAssigneeEmployeeId() { return assigneeEmployeeId; }
    public void setAssigneeEmployeeId(UUID assigneeEmployeeId) { this.assigneeEmployeeId = assigneeEmployeeId; }
    public LocalDate getPurchaseDate() { return purchaseDate; }
    public void setPurchaseDate(LocalDate purchaseDate) { this.purchaseDate = purchaseDate; }
    public BigDecimal getPurchaseCost() { return purchaseCost; }
    public void setPurchaseCost(BigDecimal purchaseCost) { this.purchaseCost = purchaseCost; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public BigDecimal getHourMeter() { return hourMeter; }
    public void setHourMeter(BigDecimal hourMeter) { this.hourMeter = hourMeter; }
    public LocalDate getLastInspectionAt() { return lastInspectionAt; }
    public void setLastInspectionAt(LocalDate lastInspectionAt) { this.lastInspectionAt = lastInspectionAt; }
    public LocalDate getNextInspectionAt() { return nextInspectionAt; }
    public void setNextInspectionAt(LocalDate nextInspectionAt) { this.nextInspectionAt = nextInspectionAt; }
    public LocalDate getPlannedReplacementAt() { return plannedReplacementAt; }
    public void setPlannedReplacementAt(LocalDate plannedReplacementAt) { this.plannedReplacementAt = plannedReplacementAt; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}