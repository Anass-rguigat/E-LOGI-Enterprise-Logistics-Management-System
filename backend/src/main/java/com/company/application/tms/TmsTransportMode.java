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
@Table(name = "tms_transport_modes")
public class TmsTransportMode {

    @Id
    private UUID id;

    @Column(name = "organisation_id")
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, columnDefinition = "text")
    private String description = "";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TmsModeCategory category = TmsModeCategory.LAND;

    @Column(name = "avg_speed_kmh", nullable = false, precision = 8, scale = 2)
    private BigDecimal avgSpeedKmh = new BigDecimal("50");

    @Column(name = "max_speed_kmh", precision = 8, scale = 2)
    private BigDecimal maxSpeedKmh;

    @Column(name = "cost_per_km", nullable = false, precision = 12, scale = 4)
    private BigDecimal costPerKm = BigDecimal.ZERO;

    @Column(name = "cost_per_hour", nullable = false, precision = 12, scale = 4)
    private BigDecimal costPerHour = BigDecimal.ZERO;

    @Column(name = "co2_g_per_km", nullable = false, precision = 12, scale = 3)
    private BigDecimal co2GPerKm = BigDecimal.ZERO;

    @Column(name = "default_load_minutes", nullable = false)
    private int defaultLoadMinutes = 30;

    @Column(name = "default_unload_minutes", nullable = false)
    private int defaultUnloadMinutes = 30;

    @Column(name = "transit_buffer_pct", nullable = false, precision = 6, scale = 2)
    private BigDecimal transitBufferPct = new BigDecimal("10");

    @Column(name = "requires_driver", nullable = false)
    private boolean requiresDriver = true;

    @Column(name = "requires_vehicle", nullable = false)
    private boolean requiresVehicle = true;

    @Column(name = "hazmat_allowed", nullable = false)
    private boolean hazmatAllowed = false;

    @Column(name = "refrigerated_capable", nullable = false)
    private boolean refrigeratedCapable = false;

    @Column(name = "system_mode", nullable = false)
    private boolean systemMode = false;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(nullable = false)
    private boolean active = true;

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
    public UUID getOrganisationId() { return organisationId; }
    public void setOrganisationId(UUID organisationId) { this.organisationId = organisationId; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public TmsModeCategory getCategory() { return category; }
    public void setCategory(TmsModeCategory category) { this.category = category; }
    public BigDecimal getAvgSpeedKmh() { return avgSpeedKmh; }
    public void setAvgSpeedKmh(BigDecimal avgSpeedKmh) { this.avgSpeedKmh = avgSpeedKmh; }
    public BigDecimal getMaxSpeedKmh() { return maxSpeedKmh; }
    public void setMaxSpeedKmh(BigDecimal maxSpeedKmh) { this.maxSpeedKmh = maxSpeedKmh; }
    public BigDecimal getCostPerKm() { return costPerKm; }
    public void setCostPerKm(BigDecimal costPerKm) { this.costPerKm = costPerKm; }
    public BigDecimal getCostPerHour() { return costPerHour; }
    public void setCostPerHour(BigDecimal costPerHour) { this.costPerHour = costPerHour; }
    public BigDecimal getCo2GPerKm() { return co2GPerKm; }
    public void setCo2GPerKm(BigDecimal co2GPerKm) { this.co2GPerKm = co2GPerKm; }
    public int getDefaultLoadMinutes() { return defaultLoadMinutes; }
    public void setDefaultLoadMinutes(int defaultLoadMinutes) { this.defaultLoadMinutes = defaultLoadMinutes; }
    public int getDefaultUnloadMinutes() { return defaultUnloadMinutes; }
    public void setDefaultUnloadMinutes(int defaultUnloadMinutes) { this.defaultUnloadMinutes = defaultUnloadMinutes; }
    public BigDecimal getTransitBufferPct() { return transitBufferPct; }
    public void setTransitBufferPct(BigDecimal transitBufferPct) { this.transitBufferPct = transitBufferPct; }
    public boolean isRequiresDriver() { return requiresDriver; }
    public void setRequiresDriver(boolean requiresDriver) { this.requiresDriver = requiresDriver; }
    public boolean isRequiresVehicle() { return requiresVehicle; }
    public void setRequiresVehicle(boolean requiresVehicle) { this.requiresVehicle = requiresVehicle; }
    public boolean isHazmatAllowed() { return hazmatAllowed; }
    public void setHazmatAllowed(boolean hazmatAllowed) { this.hazmatAllowed = hazmatAllowed; }
    public boolean isRefrigeratedCapable() { return refrigeratedCapable; }
    public void setRefrigeratedCapable(boolean refrigeratedCapable) { this.refrigeratedCapable = refrigeratedCapable; }
    public boolean isSystemMode() { return systemMode; }
    public void setSystemMode(boolean systemMode) { this.systemMode = systemMode; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
