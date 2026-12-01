package com.company.application.count;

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
@Table(name = "inventory_counts")
public class InventoryCount {

    @Id
    private UUID id;

    @Column(nullable = false, length = 32)
    private String number;

    @Column(name = "warehouse_id", nullable = false)
    private UUID warehouseId;

    @Enumerated(EnumType.STRING)
    @Column(name = "count_scope", nullable = false, length = 32)
    private InventoryCountScope countScope;

    @Enumerated(EnumType.STRING)
    @Column(name = "count_mode", nullable = false, length = 32)
    private InventoryCountMode countMode;

    @Column(name = "blind_count", nullable = false)
    private boolean blindCount = false;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private InventoryCountStatus status = InventoryCountStatus.DRAFT;

    @Column(name = "scope_zone_id")
    private UUID scopeZoneId;

    @Column(name = "frozen_at")
    private Instant frozenAt;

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
    public String getNumber() { return number; }
    public void setNumber(String number) { this.number = number; }
    public UUID getWarehouseId() { return warehouseId; }
    public void setWarehouseId(UUID warehouseId) { this.warehouseId = warehouseId; }
    public InventoryCountScope getCountScope() { return countScope; }
    public void setCountScope(InventoryCountScope countScope) { this.countScope = countScope; }
    public InventoryCountMode getCountMode() { return countMode; }
    public void setCountMode(InventoryCountMode countMode) { this.countMode = countMode; }
    public boolean isBlindCount() { return blindCount; }
    public void setBlindCount(boolean blindCount) { this.blindCount = blindCount; }
    public InventoryCountStatus getStatus() { return status; }
    public void setStatus(InventoryCountStatus status) { this.status = status; }
    public UUID getScopeZoneId() { return scopeZoneId; }
    public void setScopeZoneId(UUID scopeZoneId) { this.scopeZoneId = scopeZoneId; }
    public Instant getFrozenAt() { return frozenAt; }
    public void setFrozenAt(Instant frozenAt) { this.frozenAt = frozenAt; }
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
