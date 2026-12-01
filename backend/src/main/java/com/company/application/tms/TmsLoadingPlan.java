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
@Table(name = "tms_loading_plans")
public class TmsLoadingPlan {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "vehicle_id")
    private UUID vehicleId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsLoadingPlanStatus status = TmsLoadingPlanStatus.DRAFT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TmsPriority priority = TmsPriority.NORMAL;

    @Column(name = "zone_code", nullable = false, length = 64)
    private String zoneCode = "";

    @Column(name = "zone_name", nullable = false, length = 200)
    private String zoneName = "";

    @Column(name = "assigned_to_user_id")
    private UUID assignedToUserId;

    @Column(name = "assigned_to_name", nullable = false, length = 200)
    private String assignedToName = "";

    @Column(name = "planned_start_at")
    private Instant plannedStartAt;

    @Column(name = "planned_end_at")
    private Instant plannedEndAt;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "validated_at")
    private Instant validatedAt;

    @Column(name = "validated_by")
    private UUID validatedBy;

    @Column(name = "authorized_at")
    private Instant authorizedAt;

    @Column(name = "authorized_by")
    private UUID authorizedBy;

    @Column(name = "departed_at")
    private Instant departedAt;

    @Column(name = "arrived_at")
    private Instant arrivedAt;

    @Column(name = "unloaded_at")
    private Instant unloadedAt;

    @Column(name = "planned_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal plannedWeightKg = BigDecimal.ZERO;

    @Column(name = "planned_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal plannedVolumeM3 = BigDecimal.ZERO;

    @Column(name = "planned_packages", nullable = false)
    private int plannedPackages = 0;

    @Column(name = "planned_pallets", nullable = false)
    private int plannedPallets = 0;

    @Column(name = "loaded_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal loadedWeightKg = BigDecimal.ZERO;

    @Column(name = "loaded_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal loadedVolumeM3 = BigDecimal.ZERO;

    @Column(name = "loaded_packages", nullable = false)
    private int loadedPackages = 0;

    @Column(name = "loaded_pallets", nullable = false)
    private int loadedPallets = 0;

    @Column(name = "vehicle_max_weight_kg", precision = 14, scale = 3)
    private BigDecimal vehicleMaxWeightKg;

    @Column(name = "vehicle_max_volume_m3", precision = 14, scale = 3)
    private BigDecimal vehicleMaxVolumeM3;

    @Column(name = "vehicle_max_pallets")
    private Integer vehicleMaxPallets;

    @Column(name = "capacity_ok", nullable = false)
    private boolean capacityOk = true;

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
    public UUID getTripId() { return tripId; }
    public void setTripId(UUID tripId) { this.tripId = tripId; }
    public UUID getVehicleId() { return vehicleId; }
    public void setVehicleId(UUID vehicleId) { this.vehicleId = vehicleId; }
    public TmsLoadingPlanStatus getStatus() { return status; }
    public void setStatus(TmsLoadingPlanStatus status) { this.status = status; }
    public TmsPriority getPriority() { return priority; }
    public void setPriority(TmsPriority priority) { this.priority = priority; }
    public String getZoneCode() { return zoneCode; }
    public void setZoneCode(String zoneCode) { this.zoneCode = zoneCode; }
    public String getZoneName() { return zoneName; }
    public void setZoneName(String zoneName) { this.zoneName = zoneName; }
    public UUID getAssignedToUserId() { return assignedToUserId; }
    public void setAssignedToUserId(UUID assignedToUserId) { this.assignedToUserId = assignedToUserId; }
    public String getAssignedToName() { return assignedToName; }
    public void setAssignedToName(String assignedToName) { this.assignedToName = assignedToName; }
    public Instant getPlannedStartAt() { return plannedStartAt; }
    public void setPlannedStartAt(Instant plannedStartAt) { this.plannedStartAt = plannedStartAt; }
    public Instant getPlannedEndAt() { return plannedEndAt; }
    public void setPlannedEndAt(Instant plannedEndAt) { this.plannedEndAt = plannedEndAt; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getValidatedAt() { return validatedAt; }
    public void setValidatedAt(Instant validatedAt) { this.validatedAt = validatedAt; }
    public UUID getValidatedBy() { return validatedBy; }
    public void setValidatedBy(UUID validatedBy) { this.validatedBy = validatedBy; }
    public Instant getAuthorizedAt() { return authorizedAt; }
    public void setAuthorizedAt(Instant authorizedAt) { this.authorizedAt = authorizedAt; }
    public UUID getAuthorizedBy() { return authorizedBy; }
    public void setAuthorizedBy(UUID authorizedBy) { this.authorizedBy = authorizedBy; }
    public Instant getDepartedAt() { return departedAt; }
    public void setDepartedAt(Instant departedAt) { this.departedAt = departedAt; }
    public Instant getArrivedAt() { return arrivedAt; }
    public void setArrivedAt(Instant arrivedAt) { this.arrivedAt = arrivedAt; }
    public Instant getUnloadedAt() { return unloadedAt; }
    public void setUnloadedAt(Instant unloadedAt) { this.unloadedAt = unloadedAt; }
    public BigDecimal getPlannedWeightKg() { return plannedWeightKg; }
    public void setPlannedWeightKg(BigDecimal plannedWeightKg) { this.plannedWeightKg = plannedWeightKg; }
    public BigDecimal getPlannedVolumeM3() { return plannedVolumeM3; }
    public void setPlannedVolumeM3(BigDecimal plannedVolumeM3) { this.plannedVolumeM3 = plannedVolumeM3; }
    public int getPlannedPackages() { return plannedPackages; }
    public void setPlannedPackages(int plannedPackages) { this.plannedPackages = plannedPackages; }
    public int getPlannedPallets() { return plannedPallets; }
    public void setPlannedPallets(int plannedPallets) { this.plannedPallets = plannedPallets; }
    public BigDecimal getLoadedWeightKg() { return loadedWeightKg; }
    public void setLoadedWeightKg(BigDecimal loadedWeightKg) { this.loadedWeightKg = loadedWeightKg; }
    public BigDecimal getLoadedVolumeM3() { return loadedVolumeM3; }
    public void setLoadedVolumeM3(BigDecimal loadedVolumeM3) { this.loadedVolumeM3 = loadedVolumeM3; }
    public int getLoadedPackages() { return loadedPackages; }
    public void setLoadedPackages(int loadedPackages) { this.loadedPackages = loadedPackages; }
    public int getLoadedPallets() { return loadedPallets; }
    public void setLoadedPallets(int loadedPallets) { this.loadedPallets = loadedPallets; }
    public BigDecimal getVehicleMaxWeightKg() { return vehicleMaxWeightKg; }
    public void setVehicleMaxWeightKg(BigDecimal vehicleMaxWeightKg) { this.vehicleMaxWeightKg = vehicleMaxWeightKg; }
    public BigDecimal getVehicleMaxVolumeM3() { return vehicleMaxVolumeM3; }
    public void setVehicleMaxVolumeM3(BigDecimal vehicleMaxVolumeM3) { this.vehicleMaxVolumeM3 = vehicleMaxVolumeM3; }
    public Integer getVehicleMaxPallets() { return vehicleMaxPallets; }
    public void setVehicleMaxPallets(Integer vehicleMaxPallets) { this.vehicleMaxPallets = vehicleMaxPallets; }
    public boolean isCapacityOk() { return capacityOk; }
    public void setCapacityOk(boolean capacityOk) { this.capacityOk = capacityOk; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
