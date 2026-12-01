package com.company.application.reception;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "expected_arrival_lines")
public class ExpectedArrivalLine {

    @Id
    private UUID id;

    @Column(name = "expected_arrival_id", nullable = false)
    private UUID expectedArrivalId;

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "qty_expected", nullable = false, precision = 14, scale = 3)
    private BigDecimal qtyExpected;

    @Column(name = "qty_received", nullable = false, precision = 14, scale = 3)
    private BigDecimal qtyReceived = BigDecimal.ZERO;

    @Column(name = "lot_hint", length = 64)
    private String lotHint;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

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
    public UUID getExpectedArrivalId() { return expectedArrivalId; }
    public void setExpectedArrivalId(UUID expectedArrivalId) { this.expectedArrivalId = expectedArrivalId; }
    public UUID getProductId() { return productId; }
    public void setProductId(UUID productId) { this.productId = productId; }
    public BigDecimal getQtyExpected() { return qtyExpected; }
    public void setQtyExpected(BigDecimal qtyExpected) { this.qtyExpected = qtyExpected; }
    public BigDecimal getQtyReceived() { return qtyReceived; }
    public void setQtyReceived(BigDecimal qtyReceived) { this.qtyReceived = qtyReceived; }
    public String getLotHint() { return lotHint; }
    public void setLotHint(String lotHint) { this.lotHint = lotHint; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
