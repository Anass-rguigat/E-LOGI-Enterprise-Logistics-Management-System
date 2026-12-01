package com.company.application.reception;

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
@Table(name = "receptions")
public class Reception {

    @Id
    private UUID id;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "warehouse_id", nullable = false)
    private UUID warehouseId;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 32)
    private ReceptionSourceType sourceType;

    @Column(name = "expected_arrival_id")
    private UUID expectedArrivalId;

    @Column(name = "from_warehouse_id")
    private UUID fromWarehouseId;

    @Column(name = "external_ref", length = 128)
    private String externalRef;

    @Column(name = "carrier_ref", length = 128)
    private String carrierRef;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ReceptionStatus status = ReceptionStatus.DRAFT;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "validated_at")
    private Instant validatedAt;

    @Column(name = "validated_by_user_id")
    private UUID validatedByUserId;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "approved_by_user_id")
    private UUID approvedByUserId;

    @Column(name = "posted_at")
    private Instant postedAt;

    @Column(name = "posted_by_user_id")
    private UUID postedByUserId;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancelled_by_user_id")
    private UUID cancelledByUserId;

    @Column(name = "cancel_reason", nullable = false, columnDefinition = "text")
    private String cancelReason = "";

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
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getNumber() { return number; }
    public void setNumber(String number) { this.number = number; }
    public UUID getWarehouseId() { return warehouseId; }
    public void setWarehouseId(UUID warehouseId) { this.warehouseId = warehouseId; }
    public ReceptionSourceType getSourceType() { return sourceType; }
    public void setSourceType(ReceptionSourceType sourceType) { this.sourceType = sourceType; }
    public UUID getExpectedArrivalId() { return expectedArrivalId; }
    public void setExpectedArrivalId(UUID expectedArrivalId) { this.expectedArrivalId = expectedArrivalId; }
    public UUID getFromWarehouseId() { return fromWarehouseId; }
    public void setFromWarehouseId(UUID fromWarehouseId) { this.fromWarehouseId = fromWarehouseId; }
    public String getExternalRef() { return externalRef; }
    public void setExternalRef(String externalRef) { this.externalRef = externalRef; }
    public String getCarrierRef() { return carrierRef; }
    public void setCarrierRef(String carrierRef) { this.carrierRef = carrierRef; }
    public ReceptionStatus getStatus() { return status; }
    public void setStatus(ReceptionStatus status) { this.status = status; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getValidatedAt() { return validatedAt; }
    public void setValidatedAt(Instant validatedAt) { this.validatedAt = validatedAt; }
    public UUID getValidatedByUserId() { return validatedByUserId; }
    public void setValidatedByUserId(UUID validatedByUserId) { this.validatedByUserId = validatedByUserId; }
    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }
    public UUID getApprovedByUserId() { return approvedByUserId; }
    public void setApprovedByUserId(UUID approvedByUserId) { this.approvedByUserId = approvedByUserId; }
    public Instant getPostedAt() { return postedAt; }
    public void setPostedAt(Instant postedAt) { this.postedAt = postedAt; }
    public UUID getPostedByUserId() { return postedByUserId; }
    public void setPostedByUserId(UUID postedByUserId) { this.postedByUserId = postedByUserId; }
    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
    public UUID getCancelledByUserId() { return cancelledByUserId; }
    public void setCancelledByUserId(UUID cancelledByUserId) { this.cancelledByUserId = cancelledByUserId; }
    public String getCancelReason() { return cancelReason; }
    public void setCancelReason(String cancelReason) { this.cancelReason = cancelReason; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
