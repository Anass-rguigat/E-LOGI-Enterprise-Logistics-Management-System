package com.company.application.reception;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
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
@Table(name = "reception_lines")
public class ReceptionLine {

    @Id
    private UUID id;

    @Column(name = "reception_id", nullable = false)
    private UUID receptionId;

    @Column(name = "line_no", nullable = false)
    private int lineNo;

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "location_id", nullable = false)
    private UUID locationId;

    @Column(name = "damaged_location_id")
    private UUID damagedLocationId;

    @Column(name = "expected_arrival_line_id")
    private UUID expectedArrivalLineId;

    @Column(name = "qty_expected", precision = 14, scale = 3)
    private BigDecimal qtyExpected;

    @Column(name = "qty_received", nullable = false, precision = 14, scale = 3)
    private BigDecimal qtyReceived = BigDecimal.ZERO;

    @Column(name = "qty_rejected", nullable = false, precision = 14, scale = 3)
    private BigDecimal qtyRejected = BigDecimal.ZERO;

    @Column(name = "qty_damaged", nullable = false, precision = 14, scale = 3)
    private BigDecimal qtyDamaged = BigDecimal.ZERO;

    @Column(name = "reject_reason", nullable = false, columnDefinition = "text")
    private String rejectReason = "";

    @Column(name = "lot_code", length = 64)
    private String lotCode;

    @Column(name = "manufactured_on")
    private LocalDate manufacturedOn;

    @Column(name = "expires_on")
    private LocalDate expiresOn;

    @Column(name = "serial_codes", nullable = false, columnDefinition = "text")
    private String serialCodes = "";

    @Enumerated(EnumType.STRING)
    @Column(name = "discrepancy_type", length = 32)
    private ReceptionDiscrepancyType discrepancyType;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "posted_lot_id")
    private UUID postedLotId;

    @Column(name = "posted_damaged_lot_id")
    private UUID postedDamagedLotId;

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
    public UUID getReceptionId() { return receptionId; }
    public void setReceptionId(UUID receptionId) { this.receptionId = receptionId; }
    public int getLineNo() { return lineNo; }
    public void setLineNo(int lineNo) { this.lineNo = lineNo; }
    public UUID getProductId() { return productId; }
    public void setProductId(UUID productId) { this.productId = productId; }
    public UUID getLocationId() { return locationId; }
    public void setLocationId(UUID locationId) { this.locationId = locationId; }
    public UUID getDamagedLocationId() { return damagedLocationId; }
    public void setDamagedLocationId(UUID damagedLocationId) { this.damagedLocationId = damagedLocationId; }
    public UUID getExpectedArrivalLineId() { return expectedArrivalLineId; }
    public void setExpectedArrivalLineId(UUID expectedArrivalLineId) { this.expectedArrivalLineId = expectedArrivalLineId; }
    public BigDecimal getQtyExpected() { return qtyExpected; }
    public void setQtyExpected(BigDecimal qtyExpected) { this.qtyExpected = qtyExpected; }
    public BigDecimal getQtyReceived() { return qtyReceived; }
    public void setQtyReceived(BigDecimal qtyReceived) { this.qtyReceived = qtyReceived; }
    public BigDecimal getQtyRejected() { return qtyRejected; }
    public void setQtyRejected(BigDecimal qtyRejected) { this.qtyRejected = qtyRejected; }
    public BigDecimal getQtyDamaged() { return qtyDamaged; }
    public void setQtyDamaged(BigDecimal qtyDamaged) { this.qtyDamaged = qtyDamaged; }
    public String getRejectReason() { return rejectReason; }
    public void setRejectReason(String rejectReason) { this.rejectReason = rejectReason; }
    public String getLotCode() { return lotCode; }
    public void setLotCode(String lotCode) { this.lotCode = lotCode; }
    public LocalDate getManufacturedOn() { return manufacturedOn; }
    public void setManufacturedOn(LocalDate manufacturedOn) { this.manufacturedOn = manufacturedOn; }
    public LocalDate getExpiresOn() { return expiresOn; }
    public void setExpiresOn(LocalDate expiresOn) { this.expiresOn = expiresOn; }
    public String getSerialCodes() { return serialCodes; }
    public void setSerialCodes(String serialCodes) { this.serialCodes = serialCodes; }
    public ReceptionDiscrepancyType getDiscrepancyType() { return discrepancyType; }
    public void setDiscrepancyType(ReceptionDiscrepancyType discrepancyType) { this.discrepancyType = discrepancyType; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getPostedLotId() { return postedLotId; }
    public void setPostedLotId(UUID postedLotId) { this.postedLotId = postedLotId; }
    public UUID getPostedDamagedLotId() { return postedDamagedLotId; }
    public void setPostedDamagedLotId(UUID postedDamagedLotId) { this.postedDamagedLotId = postedDamagedLotId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
