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
@Table(name = "tms_vehicles")
public class TmsVehicle {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String code;

    @Column(name = "plate_number", nullable = false, length = 64)
    private String plateNumber;

    @Column(nullable = false, length = 200)
    private String name = "";

    @Column(name = "mode_id", nullable = false)
    private UUID modeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_type", nullable = false, length = 32)
    private TmsVehicleType vehicleType = TmsVehicleType.TRUCK;

    @Column(nullable = false, length = 80)
    private String make = "";

    @Column(nullable = false, length = 80)
    private String model = "";

    @Column(name = "model_year")
    private Integer modelYear;

    @Column(nullable = false, length = 64)
    private String vin = "";

    @Column(nullable = false, length = 40)
    private String color = "";

    @Column(name = "max_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal maxWeightKg = BigDecimal.ZERO;

    @Column(name = "max_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal maxVolumeM3 = BigDecimal.ZERO;

    @Column(name = "max_pallets", nullable = false)
    private int maxPallets = 0;

    @Column(name = "length_m", nullable = false, precision = 10, scale = 3)
    private BigDecimal lengthM = BigDecimal.ZERO;

    @Column(name = "width_m", nullable = false, precision = 10, scale = 3)
    private BigDecimal widthM = BigDecimal.ZERO;

    @Column(name = "height_m", nullable = false, precision = 10, scale = 3)
    private BigDecimal heightM = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "fuel_type", nullable = false, length = 32)
    private TmsFuelType fuelType = TmsFuelType.DIESEL;

    @Column(name = "fuel_capacity_l", nullable = false, precision = 10, scale = 2)
    private BigDecimal fuelCapacityL = BigDecimal.ZERO;

    @Column(name = "expected_consumption_l_per_100km", nullable = false, precision = 8, scale = 2)
    private BigDecimal expectedConsumptionLPer100Km = new BigDecimal("28.00");

    @Column(name = "odometer_km", nullable = false, precision = 12, scale = 1)
    private BigDecimal odometerKm = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "operational_status", nullable = false, length = 32)
    private TmsVehicleOpsStatus operationalStatus = TmsVehicleOpsStatus.AVAILABLE;

    @Column(name = "home_location_id")
    private UUID homeLocationId;

    @Column(name = "insurance_expiry")
    private LocalDate insuranceExpiry;

    @Column(name = "registration_expiry")
    private LocalDate registrationExpiry;

    @Column(name = "technical_inspection_expiry")
    private LocalDate technicalInspectionExpiry;

    @Column(name = "last_service_at")
    private LocalDate lastServiceAt;

    @Column(name = "next_service_at")
    private LocalDate nextServiceAt;

    @Column(name = "gps_device_id", nullable = false, length = 80)
    private String gpsDeviceId = "";

    @Enumerated(EnumType.STRING)
    @Column(name = "gps_provider", nullable = false, length = 32)
    private TmsGpsProvider gpsProvider = TmsGpsProvider.NONE;

    @Column(name = "gps_last_seen_at")
    private Instant gpsLastSeenAt;

    @Column(name = "gps_last_lat", precision = 10, scale = 7)
    private BigDecimal gpsLastLat;

    @Column(name = "gps_last_lng", precision = 10, scale = 7)
    private BigDecimal gpsLastLng;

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
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getPlateNumber() { return plateNumber; }
    public void setPlateNumber(String plateNumber) { this.plateNumber = plateNumber; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public UUID getModeId() { return modeId; }
    public void setModeId(UUID modeId) { this.modeId = modeId; }
    public TmsVehicleType getVehicleType() { return vehicleType; }
    public void setVehicleType(TmsVehicleType vehicleType) { this.vehicleType = vehicleType; }
    public String getMake() { return make; }
    public void setMake(String make) { this.make = make; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public Integer getModelYear() { return modelYear; }
    public void setModelYear(Integer modelYear) { this.modelYear = modelYear; }
    public String getVin() { return vin; }
    public void setVin(String vin) { this.vin = vin; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public BigDecimal getMaxWeightKg() { return maxWeightKg; }
    public void setMaxWeightKg(BigDecimal maxWeightKg) { this.maxWeightKg = maxWeightKg; }
    public BigDecimal getMaxVolumeM3() { return maxVolumeM3; }
    public void setMaxVolumeM3(BigDecimal maxVolumeM3) { this.maxVolumeM3 = maxVolumeM3; }
    public int getMaxPallets() { return maxPallets; }
    public void setMaxPallets(int maxPallets) { this.maxPallets = maxPallets; }
    public BigDecimal getLengthM() { return lengthM; }
    public void setLengthM(BigDecimal lengthM) { this.lengthM = lengthM; }
    public BigDecimal getWidthM() { return widthM; }
    public void setWidthM(BigDecimal widthM) { this.widthM = widthM; }
    public BigDecimal getHeightM() { return heightM; }
    public void setHeightM(BigDecimal heightM) { this.heightM = heightM; }
    public TmsFuelType getFuelType() { return fuelType; }
    public void setFuelType(TmsFuelType fuelType) { this.fuelType = fuelType; }
    public BigDecimal getFuelCapacityL() { return fuelCapacityL; }
    public void setFuelCapacityL(BigDecimal fuelCapacityL) { this.fuelCapacityL = fuelCapacityL; }
    public BigDecimal getExpectedConsumptionLPer100Km() { return expectedConsumptionLPer100Km; }
    public void setExpectedConsumptionLPer100Km(BigDecimal expectedConsumptionLPer100Km) {
        this.expectedConsumptionLPer100Km = expectedConsumptionLPer100Km;
    }
    public BigDecimal getOdometerKm() { return odometerKm; }
    public void setOdometerKm(BigDecimal odometerKm) { this.odometerKm = odometerKm; }
    public TmsVehicleOpsStatus getOperationalStatus() { return operationalStatus; }
    public void setOperationalStatus(TmsVehicleOpsStatus operationalStatus) { this.operationalStatus = operationalStatus; }
    public UUID getHomeLocationId() { return homeLocationId; }
    public void setHomeLocationId(UUID homeLocationId) { this.homeLocationId = homeLocationId; }
    public LocalDate getInsuranceExpiry() { return insuranceExpiry; }
    public void setInsuranceExpiry(LocalDate insuranceExpiry) { this.insuranceExpiry = insuranceExpiry; }
    public LocalDate getRegistrationExpiry() { return registrationExpiry; }
    public void setRegistrationExpiry(LocalDate registrationExpiry) { this.registrationExpiry = registrationExpiry; }
    public LocalDate getTechnicalInspectionExpiry() { return technicalInspectionExpiry; }
    public void setTechnicalInspectionExpiry(LocalDate technicalInspectionExpiry) {
        this.technicalInspectionExpiry = technicalInspectionExpiry;
    }
    public LocalDate getLastServiceAt() { return lastServiceAt; }
    public void setLastServiceAt(LocalDate lastServiceAt) { this.lastServiceAt = lastServiceAt; }
    public LocalDate getNextServiceAt() { return nextServiceAt; }
    public void setNextServiceAt(LocalDate nextServiceAt) { this.nextServiceAt = nextServiceAt; }
    public String getGpsDeviceId() { return gpsDeviceId; }
    public void setGpsDeviceId(String gpsDeviceId) { this.gpsDeviceId = gpsDeviceId; }
    public TmsGpsProvider getGpsProvider() { return gpsProvider; }
    public void setGpsProvider(TmsGpsProvider gpsProvider) { this.gpsProvider = gpsProvider; }
    public Instant getGpsLastSeenAt() { return gpsLastSeenAt; }
    public void setGpsLastSeenAt(Instant gpsLastSeenAt) { this.gpsLastSeenAt = gpsLastSeenAt; }
    public BigDecimal getGpsLastLat() { return gpsLastLat; }
    public void setGpsLastLat(BigDecimal gpsLastLat) { this.gpsLastLat = gpsLastLat; }
    public BigDecimal getGpsLastLng() { return gpsLastLng; }
    public void setGpsLastLng(BigDecimal gpsLastLng) { this.gpsLastLng = gpsLastLng; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
