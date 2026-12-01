package com.company.application.count;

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
@Table(name = "inventory_count_lines")
public class InventoryCountLine {

    @Id
    private UUID id;

    @Column(name = "count_id", nullable = false)
    private UUID countId;

    @Column(name = "line_no", nullable = false)
    private int lineNo;

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "location_id", nullable = false)
    private UUID locationId;

    @Column(name = "lot_id")
    private UUID lotId;

    @Column(name = "system_qty", nullable = false, precision = 14, scale = 3)
    private BigDecimal systemQty = BigDecimal.ZERO;

    @Column(name = "counted_qty", precision = 14, scale = 3)
    private BigDecimal countedQty;

    @Column(name = "variance_qty", precision = 14, scale = 3)
    private BigDecimal varianceQty;

    @Enumerated(EnumType.STRING)
    @Column(name = "discrepancy_type", length = 32)
    private CountDiscrepancyType discrepancyType;

    @Column(name = "serial_codes", nullable = false, columnDefinition = "text")
    private String serialCodes = "";

    @Column(name = "assigned_employee_id")
    private UUID assignedEmployeeId;

    @Column(name = "counted_at")
    private Instant countedAt;

    @Column(name = "counted_by_employee_id")
    private UUID countedByEmployeeId;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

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
    public UUID getCountId() { return countId; }
    public void setCountId(UUID countId) { this.countId = countId; }
    public int getLineNo() { return lineNo; }
    public void setLineNo(int lineNo) { this.lineNo = lineNo; }
    public UUID getProductId() { return productId; }
    public void setProductId(UUID productId) { this.productId = productId; }
    public UUID getLocationId() { return locationId; }
    public void setLocationId(UUID locationId) { this.locationId = locationId; }
    public UUID getLotId() { return lotId; }
    public void setLotId(UUID lotId) { this.lotId = lotId; }
    public BigDecimal getSystemQty() { return systemQty; }
    public void setSystemQty(BigDecimal systemQty) { this.systemQty = systemQty; }
    public BigDecimal getCountedQty() { return countedQty; }
    public void setCountedQty(BigDecimal countedQty) { this.countedQty = countedQty; }
    public BigDecimal getVarianceQty() { return varianceQty; }
    public void setVarianceQty(BigDecimal varianceQty) { this.varianceQty = varianceQty; }
    public CountDiscrepancyType getDiscrepancyType() { return discrepancyType; }
    public void setDiscrepancyType(CountDiscrepancyType discrepancyType) { this.discrepancyType = discrepancyType; }
    public String getSerialCodes() { return serialCodes; }
    public void setSerialCodes(String serialCodes) { this.serialCodes = serialCodes; }
    public UUID getAssignedEmployeeId() { return assignedEmployeeId; }
    public void setAssignedEmployeeId(UUID assignedEmployeeId) { this.assignedEmployeeId = assignedEmployeeId; }
    public Instant getCountedAt() { return countedAt; }
    public void setCountedAt(Instant countedAt) { this.countedAt = countedAt; }
    public UUID getCountedByEmployeeId() { return countedByEmployeeId; }
    public void setCountedByEmployeeId(UUID countedByEmployeeId) { this.countedByEmployeeId = countedByEmployeeId; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
