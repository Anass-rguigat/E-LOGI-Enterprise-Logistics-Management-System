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
@Table(name = "tms_loading_plan_lines")
public class TmsLoadingPlanLine {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "shipment_id", nullable = false)
    private UUID shipmentId;

    @Column(name = "shipment_number", nullable = false, length = 32)
    private String shipmentNumber = "";

    @Column(nullable = false, length = 128)
    private String barcode = "";

    @Column(name = "load_sequence", nullable = false)
    private int loadSequence = 1;

    @Enumerated(EnumType.STRING)
    @Column(name = "load_priority", nullable = false, length = 16)
    private TmsPriority loadPriority = TmsPriority.NORMAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "line_status", nullable = false, length = 32)
    private TmsLoadingLineStatus lineStatus = TmsLoadingLineStatus.PENDING;

    @Column(name = "planned_packages", nullable = false)
    private int plannedPackages = 0;

    @Column(name = "planned_pallets", nullable = false)
    private int plannedPallets = 0;

    @Column(name = "planned_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal plannedWeightKg = BigDecimal.ZERO;

    @Column(name = "planned_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal plannedVolumeM3 = BigDecimal.ZERO;

    @Column(name = "loaded_packages", nullable = false)
    private int loadedPackages = 0;

    @Column(name = "loaded_pallets", nullable = false)
    private int loadedPallets = 0;

    @Column(name = "loaded_weight_kg", nullable = false, precision = 14, scale = 3)
    private BigDecimal loadedWeightKg = BigDecimal.ZERO;

    @Column(name = "loaded_volume_m3", nullable = false, precision = 14, scale = 3)
    private BigDecimal loadedVolumeM3 = BigDecimal.ZERO;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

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
    public UUID getPlanId() { return planId; }
    public void setPlanId(UUID planId) { this.planId = planId; }
    public UUID getShipmentId() { return shipmentId; }
    public void setShipmentId(UUID shipmentId) { this.shipmentId = shipmentId; }
    public String getShipmentNumber() { return shipmentNumber; }
    public void setShipmentNumber(String shipmentNumber) { this.shipmentNumber = shipmentNumber; }
    public String getBarcode() { return barcode; }
    public void setBarcode(String barcode) { this.barcode = barcode; }
    public int getLoadSequence() { return loadSequence; }
    public void setLoadSequence(int loadSequence) { this.loadSequence = loadSequence; }
    public TmsPriority getLoadPriority() { return loadPriority; }
    public void setLoadPriority(TmsPriority loadPriority) { this.loadPriority = loadPriority; }
    public TmsLoadingLineStatus getLineStatus() { return lineStatus; }
    public void setLineStatus(TmsLoadingLineStatus lineStatus) { this.lineStatus = lineStatus; }
    public int getPlannedPackages() { return plannedPackages; }
    public void setPlannedPackages(int plannedPackages) { this.plannedPackages = plannedPackages; }
    public int getPlannedPallets() { return plannedPallets; }
    public void setPlannedPallets(int plannedPallets) { this.plannedPallets = plannedPallets; }
    public BigDecimal getPlannedWeightKg() { return plannedWeightKg; }
    public void setPlannedWeightKg(BigDecimal plannedWeightKg) { this.plannedWeightKg = plannedWeightKg; }
    public BigDecimal getPlannedVolumeM3() { return plannedVolumeM3; }
    public void setPlannedVolumeM3(BigDecimal plannedVolumeM3) { this.plannedVolumeM3 = plannedVolumeM3; }
    public int getLoadedPackages() { return loadedPackages; }
    public void setLoadedPackages(int loadedPackages) { this.loadedPackages = loadedPackages; }
    public int getLoadedPallets() { return loadedPallets; }
    public void setLoadedPallets(int loadedPallets) { this.loadedPallets = loadedPallets; }
    public BigDecimal getLoadedWeightKg() { return loadedWeightKg; }
    public void setLoadedWeightKg(BigDecimal loadedWeightKg) { this.loadedWeightKg = loadedWeightKg; }
    public BigDecimal getLoadedVolumeM3() { return loadedVolumeM3; }
    public void setLoadedVolumeM3(BigDecimal loadedVolumeM3) { this.loadedVolumeM3 = loadedVolumeM3; }
    public Instant getConfirmedAt() { return confirmedAt; }
    public void setConfirmedAt(Instant confirmedAt) { this.confirmedAt = confirmedAt; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
