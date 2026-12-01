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
@Table(name = "tms_trips")
public class TmsTrip {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsTripStatus status = TmsTripStatus.PLANNED;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TmsPriority priority = TmsPriority.NORMAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "service_type", nullable = false, length = 32)
    private TmsServiceType serviceType = TmsServiceType.STANDARD;

    @Column(name = "external_reference", nullable = false, length = 128)
    private String externalReference = "";

    @Column(name = "mode_id", nullable = false)
    private UUID modeId;

    @Column(name = "vehicle_id")
    private UUID vehicleId;

    @Column(name = "driver_id")
    private UUID driverId;

    @Column(name = "origin_location_id")
    private UUID originLocationId;

    @Column(name = "dest_location_id")
    private UUID destLocationId;

    @Column(name = "scheduled_departure")
    private Instant scheduledDeparture;

    @Column(name = "scheduled_arrival")
    private Instant scheduledArrival;

    @Column(name = "actual_departure")
    private Instant actualDeparture;

    @Column(name = "actual_arrival")
    private Instant actualArrival;

    @Column(name = "planned_loading_at")
    private Instant plannedLoadingAt;

    @Column(name = "planned_unload_at")
    private Instant plannedUnloadAt;

    @Column(name = "distance_km", precision = 12, scale = 3)
    private BigDecimal distanceKm;

    @Column(name = "eta_minutes")
    private Integer etaMinutes;

    @Column(name = "odometer_start_km", precision = 14, scale = 1)
    private BigDecimal odometerStartKm;

    @Column(name = "odometer_end_km", precision = 14, scale = 1)
    private BigDecimal odometerEndKm;

    @Column(name = "actual_distance_km", precision = 12, scale = 3)
    private BigDecimal actualDistanceKm;

    @Column(name = "total_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal totalWeightKg = BigDecimal.ZERO;

    @Column(name = "total_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal totalVolumeM3 = BigDecimal.ZERO;

    @Column(name = "estimated_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal estimatedCost = BigDecimal.ZERO;

    @Column(name = "co2_kg_estimated", nullable = false, precision = 14, scale = 3)
    private BigDecimal co2KgEstimated = BigDecimal.ZERO;

    @Column(name = "cancel_reason", nullable = false, columnDefinition = "text")
    private String cancelReason = "";

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancelled_by_user_id")
    private UUID cancelledByUserId;

    @Column(name = "completed_at")
    private Instant completedAt;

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
    public TmsTripStatus getStatus() { return status; }
    public void setStatus(TmsTripStatus status) { this.status = status; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public TmsPriority getPriority() { return priority; }
    public void setPriority(TmsPriority priority) { this.priority = priority; }
    public TmsServiceType getServiceType() { return serviceType; }
    public void setServiceType(TmsServiceType serviceType) { this.serviceType = serviceType; }
    public String getExternalReference() { return externalReference; }
    public void setExternalReference(String externalReference) { this.externalReference = externalReference; }
    public UUID getModeId() { return modeId; }
    public void setModeId(UUID modeId) { this.modeId = modeId; }
    public UUID getVehicleId() { return vehicleId; }
    public void setVehicleId(UUID vehicleId) { this.vehicleId = vehicleId; }
    public UUID getDriverId() { return driverId; }
    public void setDriverId(UUID driverId) { this.driverId = driverId; }
    public UUID getOriginLocationId() { return originLocationId; }
    public void setOriginLocationId(UUID originLocationId) { this.originLocationId = originLocationId; }
    public UUID getDestLocationId() { return destLocationId; }
    public void setDestLocationId(UUID destLocationId) { this.destLocationId = destLocationId; }
    public Instant getScheduledDeparture() { return scheduledDeparture; }
    public void setScheduledDeparture(Instant scheduledDeparture) { this.scheduledDeparture = scheduledDeparture; }
    public Instant getScheduledArrival() { return scheduledArrival; }
    public void setScheduledArrival(Instant scheduledArrival) { this.scheduledArrival = scheduledArrival; }
    public Instant getActualDeparture() { return actualDeparture; }
    public void setActualDeparture(Instant actualDeparture) { this.actualDeparture = actualDeparture; }
    public Instant getActualArrival() { return actualArrival; }
    public void setActualArrival(Instant actualArrival) { this.actualArrival = actualArrival; }
    public Instant getPlannedLoadingAt() { return plannedLoadingAt; }
    public void setPlannedLoadingAt(Instant plannedLoadingAt) { this.plannedLoadingAt = plannedLoadingAt; }
    public Instant getPlannedUnloadAt() { return plannedUnloadAt; }
    public void setPlannedUnloadAt(Instant plannedUnloadAt) { this.plannedUnloadAt = plannedUnloadAt; }
    public BigDecimal getDistanceKm() { return distanceKm; }
    public void setDistanceKm(BigDecimal distanceKm) { this.distanceKm = distanceKm; }
    public Integer getEtaMinutes() { return etaMinutes; }
    public void setEtaMinutes(Integer etaMinutes) { this.etaMinutes = etaMinutes; }
    public BigDecimal getOdometerStartKm() { return odometerStartKm; }
    public void setOdometerStartKm(BigDecimal odometerStartKm) { this.odometerStartKm = odometerStartKm; }
    public BigDecimal getOdometerEndKm() { return odometerEndKm; }
    public void setOdometerEndKm(BigDecimal odometerEndKm) { this.odometerEndKm = odometerEndKm; }
    public BigDecimal getActualDistanceKm() { return actualDistanceKm; }
    public void setActualDistanceKm(BigDecimal actualDistanceKm) { this.actualDistanceKm = actualDistanceKm; }
    public BigDecimal getTotalWeightKg() { return totalWeightKg; }
    public void setTotalWeightKg(BigDecimal totalWeightKg) { this.totalWeightKg = totalWeightKg; }
    public BigDecimal getTotalVolumeM3() { return totalVolumeM3; }
    public void setTotalVolumeM3(BigDecimal totalVolumeM3) { this.totalVolumeM3 = totalVolumeM3; }
    public BigDecimal getEstimatedCost() { return estimatedCost; }
    public void setEstimatedCost(BigDecimal estimatedCost) { this.estimatedCost = estimatedCost; }
    public BigDecimal getCo2KgEstimated() { return co2KgEstimated; }
    public void setCo2KgEstimated(BigDecimal co2KgEstimated) { this.co2KgEstimated = co2KgEstimated; }
    public String getCancelReason() { return cancelReason; }
    public void setCancelReason(String cancelReason) { this.cancelReason = cancelReason; }
    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
    public UUID getCancelledByUserId() { return cancelledByUserId; }
    public void setCancelledByUserId(UUID cancelledByUserId) { this.cancelledByUserId = cancelledByUserId; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
