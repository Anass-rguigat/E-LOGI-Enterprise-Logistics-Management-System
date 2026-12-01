package com.company.application.tms;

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
@Table(name = "tms_trip_stops")
public class TmsTripStop {

    @Id
    private UUID id;

    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "seq_no", nullable = false)
    private int seqNo;

    @Column(name = "location_id", nullable = false)
    private UUID locationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "stop_type", nullable = false, length = 32)
    private TmsStopType stopType = TmsStopType.STOP;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsStopStatus status = TmsStopStatus.PENDING;

    @Column(name = "planned_arrival")
    private Instant plannedArrival;

    @Column(name = "actual_arrival")
    private Instant actualArrival;

    @Column(name = "planned_departure")
    private Instant plannedDeparture;

    @Column(name = "actual_departure")
    private Instant actualDeparture;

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
    public UUID getTripId() { return tripId; }
    public void setTripId(UUID tripId) { this.tripId = tripId; }
    public int getSeqNo() { return seqNo; }
    public void setSeqNo(int seqNo) { this.seqNo = seqNo; }
    public UUID getLocationId() { return locationId; }
    public void setLocationId(UUID locationId) { this.locationId = locationId; }
    public TmsStopType getStopType() { return stopType; }
    public void setStopType(TmsStopType stopType) { this.stopType = stopType; }
    public TmsStopStatus getStatus() { return status; }
    public void setStatus(TmsStopStatus status) { this.status = status; }
    public Instant getPlannedArrival() { return plannedArrival; }
    public void setPlannedArrival(Instant plannedArrival) { this.plannedArrival = plannedArrival; }
    public Instant getActualArrival() { return actualArrival; }
    public void setActualArrival(Instant actualArrival) { this.actualArrival = actualArrival; }
    public Instant getPlannedDeparture() { return plannedDeparture; }
    public void setPlannedDeparture(Instant plannedDeparture) { this.plannedDeparture = plannedDeparture; }
    public Instant getActualDeparture() { return actualDeparture; }
    public void setActualDeparture(Instant actualDeparture) { this.actualDeparture = actualDeparture; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}