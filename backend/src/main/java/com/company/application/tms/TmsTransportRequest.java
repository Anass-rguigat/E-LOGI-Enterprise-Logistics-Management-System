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
@Table(name = "tms_transport_requests")
public class TmsTransportRequest {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsPriority priority = TmsPriority.NORMAL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsRequestStatus status = TmsRequestStatus.DRAFT;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(length = 128)
    private String reference;

    @Column(name = "logistics_request_id")
    private UUID logisticsRequestId;

    @Column(name = "origin_location_id")
    private UUID originLocationId;

    @Column(name = "dest_location_id")
    private UUID destLocationId;

    @Column(name = "mode_id")
    private UUID modeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "service_type", nullable = false, length = 32)
    private TmsServiceType serviceType = TmsServiceType.STANDARD;

    @Column(name = "cargo_description", nullable = false, columnDefinition = "text")
    private String cargoDescription = "";

    @Column(name = "estimated_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal estimatedWeightKg = BigDecimal.ZERO;

    @Column(name = "estimated_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal estimatedVolumeM3 = BigDecimal.ZERO;

    @Column(name = "estimated_packages", nullable = false)
    private int estimatedPackages = 0;

    @Column(name = "pallet_count", nullable = false)
    private int palletCount = 0;

    @Column(nullable = false)
    private boolean hazmat = false;

    @Column(name = "temperature_controlled", nullable = false)
    private boolean temperatureControlled = false;

    @Column(name = "customer_name", nullable = false, length = 200)
    private String customerName = "";

    @Column(name = "contact_name", nullable = false, length = 200)
    private String contactName = "";

    @Column(name = "contact_phone", nullable = false, length = 64)
    private String contactPhone = "";

    @Column(name = "requested_at")
    private Instant requestedAt;

    @Column(name = "scheduled_at")
    private Instant scheduledAt;

    @Column(name = "due_at")
    private Instant dueAt;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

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
    public TmsPriority getPriority() { return priority; }
    public void setPriority(TmsPriority priority) { this.priority = priority; }
    public TmsRequestStatus getStatus() { return status; }
    public void setStatus(TmsRequestStatus status) { this.status = status; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }
    public UUID getLogisticsRequestId() { return logisticsRequestId; }
    public void setLogisticsRequestId(UUID logisticsRequestId) { this.logisticsRequestId = logisticsRequestId; }
    public UUID getOriginLocationId() { return originLocationId; }
    public void setOriginLocationId(UUID originLocationId) { this.originLocationId = originLocationId; }
    public UUID getDestLocationId() { return destLocationId; }
    public void setDestLocationId(UUID destLocationId) { this.destLocationId = destLocationId; }
    public UUID getModeId() { return modeId; }
    public void setModeId(UUID modeId) { this.modeId = modeId; }
    public TmsServiceType getServiceType() { return serviceType; }
    public void setServiceType(TmsServiceType serviceType) { this.serviceType = serviceType; }
    public String getCargoDescription() { return cargoDescription; }
    public void setCargoDescription(String cargoDescription) { this.cargoDescription = cargoDescription; }
    public BigDecimal getEstimatedWeightKg() { return estimatedWeightKg; }
    public void setEstimatedWeightKg(BigDecimal estimatedWeightKg) { this.estimatedWeightKg = estimatedWeightKg; }
    public BigDecimal getEstimatedVolumeM3() { return estimatedVolumeM3; }
    public void setEstimatedVolumeM3(BigDecimal estimatedVolumeM3) { this.estimatedVolumeM3 = estimatedVolumeM3; }
    public int getEstimatedPackages() { return estimatedPackages; }
    public void setEstimatedPackages(int estimatedPackages) { this.estimatedPackages = estimatedPackages; }
    public int getPalletCount() { return palletCount; }
    public void setPalletCount(int palletCount) { this.palletCount = palletCount; }
    public boolean isHazmat() { return hazmat; }
    public void setHazmat(boolean hazmat) { this.hazmat = hazmat; }
    public boolean isTemperatureControlled() { return temperatureControlled; }
    public void setTemperatureControlled(boolean temperatureControlled) { this.temperatureControlled = temperatureControlled; }
    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }
    public String getContactName() { return contactName; }
    public void setContactName(String contactName) { this.contactName = contactName; }
    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }
    public Instant getRequestedAt() { return requestedAt; }
    public void setRequestedAt(Instant requestedAt) { this.requestedAt = requestedAt; }
    public Instant getScheduledAt() { return scheduledAt; }
    public void setScheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; }
    public Instant getDueAt() { return dueAt; }
    public void setDueAt(Instant dueAt) { this.dueAt = dueAt; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}