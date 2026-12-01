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
@Table(name = "tms_shipments")
public class TmsShipment {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "request_id")
    private UUID requestId;

    @Column(name = "group_id")
    private UUID groupId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsShipmentStatus status = TmsShipmentStatus.DRAFT;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "origin_location_id", nullable = false)
    private UUID originLocationId;

    @Column(name = "dest_location_id", nullable = false)
    private UUID destLocationId;

    @Column(name = "weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal weightKg = BigDecimal.ZERO;

    @Column(name = "volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal volumeM3 = BigDecimal.ZERO;

    @Column(name = "package_count", nullable = false)
    private int packageCount = 1;

    @Column(name = "mode_id")
    private UUID modeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "service_type", nullable = false, length = 32)
    private TmsServiceType serviceType = TmsServiceType.STANDARD;

    @Column(name = "cargo_description", nullable = false, columnDefinition = "text")
    private String cargoDescription = "";

    @Column(name = "pallet_count", nullable = false)
    private int palletCount = 0;

    @Column(nullable = false)
    private boolean hazmat = false;

    @Column(name = "temperature_min_c", precision = 6, scale = 2)
    private BigDecimal temperatureMinC;

    @Column(name = "temperature_max_c", precision = 6, scale = 2)
    private BigDecimal temperatureMaxC;

    @Column(name = "customer_reference", nullable = false, length = 128)
    private String customerReference = "";

    @Column(name = "special_instructions", nullable = false, columnDefinition = "text")
    private String specialInstructions = "";

    @Column(name = "pickup_window_start")
    private Instant pickupWindowStart;

    @Column(name = "pickup_window_end")
    private Instant pickupWindowEnd;

    @Column(name = "delivery_window_start")
    private Instant deliveryWindowStart;

    @Column(name = "delivery_window_end")
    private Instant deliveryWindowEnd;

    @Column(name = "declared_value", nullable = false, precision = 14, scale = 2)
    private BigDecimal declaredValue = BigDecimal.ZERO;

    @Column(name = "fail_reason", nullable = false, columnDefinition = "text")
    private String failReason = "";

    @Column(name = "delivered_at")
    private Instant deliveredAt;

    @Column(name = "failed_at")
    private Instant failedAt;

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
    public String getNumber() { return number; }
    public void setNumber(String number) { this.number = number; }
    public UUID getRequestId() { return requestId; }
    public void setRequestId(UUID requestId) { this.requestId = requestId; }
    public UUID getGroupId() { return groupId; }
    public void setGroupId(UUID groupId) { this.groupId = groupId; }
    public TmsShipmentStatus getStatus() { return status; }
    public void setStatus(TmsShipmentStatus status) { this.status = status; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getOriginLocationId() { return originLocationId; }
    public void setOriginLocationId(UUID originLocationId) { this.originLocationId = originLocationId; }
    public UUID getDestLocationId() { return destLocationId; }
    public void setDestLocationId(UUID destLocationId) { this.destLocationId = destLocationId; }
    public BigDecimal getWeightKg() { return weightKg; }
    public void setWeightKg(BigDecimal weightKg) { this.weightKg = weightKg; }
    public BigDecimal getVolumeM3() { return volumeM3; }
    public void setVolumeM3(BigDecimal volumeM3) { this.volumeM3 = volumeM3; }
    public int getPackageCount() { return packageCount; }
    public void setPackageCount(int packageCount) { this.packageCount = packageCount; }
    public UUID getModeId() { return modeId; }
    public void setModeId(UUID modeId) { this.modeId = modeId; }
    public TmsServiceType getServiceType() { return serviceType; }
    public void setServiceType(TmsServiceType serviceType) { this.serviceType = serviceType; }
    public String getCargoDescription() { return cargoDescription; }
    public void setCargoDescription(String cargoDescription) { this.cargoDescription = cargoDescription; }
    public int getPalletCount() { return palletCount; }
    public void setPalletCount(int palletCount) { this.palletCount = palletCount; }
    public boolean isHazmat() { return hazmat; }
    public void setHazmat(boolean hazmat) { this.hazmat = hazmat; }
    public BigDecimal getTemperatureMinC() { return temperatureMinC; }
    public void setTemperatureMinC(BigDecimal temperatureMinC) { this.temperatureMinC = temperatureMinC; }
    public BigDecimal getTemperatureMaxC() { return temperatureMaxC; }
    public void setTemperatureMaxC(BigDecimal temperatureMaxC) { this.temperatureMaxC = temperatureMaxC; }
    public String getCustomerReference() { return customerReference; }
    public void setCustomerReference(String customerReference) { this.customerReference = customerReference; }
    public String getSpecialInstructions() { return specialInstructions; }
    public void setSpecialInstructions(String specialInstructions) { this.specialInstructions = specialInstructions; }
    public Instant getPickupWindowStart() { return pickupWindowStart; }
    public void setPickupWindowStart(Instant pickupWindowStart) { this.pickupWindowStart = pickupWindowStart; }
    public Instant getPickupWindowEnd() { return pickupWindowEnd; }
    public void setPickupWindowEnd(Instant pickupWindowEnd) { this.pickupWindowEnd = pickupWindowEnd; }
    public Instant getDeliveryWindowStart() { return deliveryWindowStart; }
    public void setDeliveryWindowStart(Instant deliveryWindowStart) { this.deliveryWindowStart = deliveryWindowStart; }
    public Instant getDeliveryWindowEnd() { return deliveryWindowEnd; }
    public void setDeliveryWindowEnd(Instant deliveryWindowEnd) { this.deliveryWindowEnd = deliveryWindowEnd; }
    public BigDecimal getDeclaredValue() { return declaredValue; }
    public void setDeclaredValue(BigDecimal declaredValue) { this.declaredValue = declaredValue; }
    public String getFailReason() { return failReason; }
    public void setFailReason(String failReason) { this.failReason = failReason; }
    public Instant getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(Instant deliveredAt) { this.deliveredAt = deliveredAt; }
    public Instant getFailedAt() { return failedAt; }
    public void setFailedAt(Instant failedAt) { this.failedAt = failedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}