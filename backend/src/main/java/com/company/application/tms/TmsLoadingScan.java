package com.company.application.tms;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "tms_loading_scans")
public class TmsLoadingScan {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "line_id")
    private UUID lineId;

    @Column(nullable = false, length = 128)
    private String barcode;

    @Column(name = "scanned_qty", nullable = false)
    private int scannedQty = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsLoadingScanResult result = TmsLoadingScanResult.OK;

    @Column(name = "scanned_by")
    private UUID scannedBy;

    @Column(name = "scanned_at", nullable = false)
    private Instant scannedAt;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) id = UUID.randomUUID();
        if (scannedAt == null) scannedAt = now;
        if (createdAt == null) createdAt = now;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOrganisationId() { return organisationId; }
    public void setOrganisationId(UUID organisationId) { this.organisationId = organisationId; }
    public UUID getPlanId() { return planId; }
    public void setPlanId(UUID planId) { this.planId = planId; }
    public UUID getLineId() { return lineId; }
    public void setLineId(UUID lineId) { this.lineId = lineId; }
    public String getBarcode() { return barcode; }
    public void setBarcode(String barcode) { this.barcode = barcode; }
    public int getScannedQty() { return scannedQty; }
    public void setScannedQty(int scannedQty) { this.scannedQty = scannedQty; }
    public TmsLoadingScanResult getResult() { return result; }
    public void setResult(TmsLoadingScanResult result) { this.result = result; }
    public UUID getScannedBy() { return scannedBy; }
    public void setScannedBy(UUID scannedBy) { this.scannedBy = scannedBy; }
    public Instant getScannedAt() { return scannedAt; }
    public void setScannedAt(Instant scannedAt) { this.scannedAt = scannedAt; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
}
