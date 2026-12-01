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
@Table(name = "tms_fuel_records")
public class TmsFuelRecord {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "vehicle_id", nullable = false)
    private UUID vehicleId;

    @Column(name = "driver_id")
    private UUID driverId;

    @Column(name = "fueled_at", nullable = false)
    private Instant fueledAt;

    @Column(name = "quantity_l", nullable = false, precision = 12, scale = 3)
    private BigDecimal quantityL = BigDecimal.ZERO;

    @Column(name = "unit_price", nullable = false, precision = 12, scale = 4)
    private BigDecimal unitPrice = BigDecimal.ZERO;

    @Column(name = "total_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal totalCost = BigDecimal.ZERO;

    @Column(nullable = false, length = 8)
    private String currency = "MAD";

    @Column(name = "odometer_km", nullable = false, precision = 12, scale = 1)
    private BigDecimal odometerKm = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "fuel_type", nullable = false, length = 32)
    private TmsFuelType fuelType = TmsFuelType.DIESEL;

    @Column(name = "station_name", nullable = false, length = 200)
    private String stationName = "";

    @Column(name = "full_tank", nullable = false)
    private boolean fullTank = true;

    @Column(name = "previous_odometer_km", precision = 12, scale = 1)
    private BigDecimal previousOdometerKm;

    @Column(name = "distance_since_prev_km", precision = 12, scale = 1)
    private BigDecimal distanceSincePrevKm;

    @Column(name = "consumption_l_per_100km", precision = 10, scale = 3)
    private BigDecimal consumptionLPer100Km;

    @Column(name = "expected_l_per_100km", precision = 10, scale = 3)
    private BigDecimal expectedLPer100Km;

    @Column(nullable = false)
    private boolean abnormal = false;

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
    public UUID getVehicleId() { return vehicleId; }
    public void setVehicleId(UUID vehicleId) { this.vehicleId = vehicleId; }
    public UUID getDriverId() { return driverId; }
    public void setDriverId(UUID driverId) { this.driverId = driverId; }
    public Instant getFueledAt() { return fueledAt; }
    public void setFueledAt(Instant fueledAt) { this.fueledAt = fueledAt; }
    public BigDecimal getQuantityL() { return quantityL; }
    public void setQuantityL(BigDecimal quantityL) { this.quantityL = quantityL; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public void setUnitPrice(BigDecimal unitPrice) { this.unitPrice = unitPrice; }
    public BigDecimal getTotalCost() { return totalCost; }
    public void setTotalCost(BigDecimal totalCost) { this.totalCost = totalCost; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public BigDecimal getOdometerKm() { return odometerKm; }
    public void setOdometerKm(BigDecimal odometerKm) { this.odometerKm = odometerKm; }
    public TmsFuelType getFuelType() { return fuelType; }
    public void setFuelType(TmsFuelType fuelType) { this.fuelType = fuelType; }
    public String getStationName() { return stationName; }
    public void setStationName(String stationName) { this.stationName = stationName; }
    public boolean isFullTank() { return fullTank; }
    public void setFullTank(boolean fullTank) { this.fullTank = fullTank; }
    public BigDecimal getPreviousOdometerKm() { return previousOdometerKm; }
    public void setPreviousOdometerKm(BigDecimal previousOdometerKm) { this.previousOdometerKm = previousOdometerKm; }
    public BigDecimal getDistanceSincePrevKm() { return distanceSincePrevKm; }
    public void setDistanceSincePrevKm(BigDecimal distanceSincePrevKm) { this.distanceSincePrevKm = distanceSincePrevKm; }
    public BigDecimal getConsumptionLPer100Km() { return consumptionLPer100Km; }
    public void setConsumptionLPer100Km(BigDecimal consumptionLPer100Km) { this.consumptionLPer100Km = consumptionLPer100Km; }
    public BigDecimal getExpectedLPer100Km() { return expectedLPer100Km; }
    public void setExpectedLPer100Km(BigDecimal expectedLPer100Km) { this.expectedLPer100Km = expectedLPer100Km; }
    public boolean isAbnormal() { return abnormal; }
    public void setAbnormal(boolean abnormal) { this.abnormal = abnormal; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
