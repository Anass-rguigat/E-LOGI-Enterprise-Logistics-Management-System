package com.company.application.reception;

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
@Table(name = "reception_discrepancies")
public class ReceptionDiscrepancy {

    @Id
    private UUID id;

    @Column(name = "reception_id", nullable = false)
    private UUID receptionId;

    @Column(name = "reception_line_id")
    private UUID receptionLineId;

    @Column(name = "expected_arrival_line_id")
    private UUID expectedArrivalLineId;

    @Enumerated(EnumType.STRING)
    @Column(name = "discrepancy_type", nullable = false, length = 32)
    private ReceptionDiscrepancyType discrepancyType;

    @Column(nullable = false, columnDefinition = "text")
    private String message;

    @Column(name = "resolution_notes", nullable = false, columnDefinition = "text")
    private String resolutionNotes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getReceptionId() { return receptionId; }
    public void setReceptionId(UUID receptionId) { this.receptionId = receptionId; }
    public UUID getReceptionLineId() { return receptionLineId; }
    public void setReceptionLineId(UUID receptionLineId) { this.receptionLineId = receptionLineId; }
    public UUID getExpectedArrivalLineId() { return expectedArrivalLineId; }
    public void setExpectedArrivalLineId(UUID expectedArrivalLineId) { this.expectedArrivalLineId = expectedArrivalLineId; }
    public ReceptionDiscrepancyType getDiscrepancyType() { return discrepancyType; }
    public void setDiscrepancyType(ReceptionDiscrepancyType discrepancyType) { this.discrepancyType = discrepancyType; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getResolutionNotes() { return resolutionNotes; }
    public void setResolutionNotes(String resolutionNotes) { this.resolutionNotes = resolutionNotes; }
    public Instant getCreatedAt() { return createdAt; }
}
