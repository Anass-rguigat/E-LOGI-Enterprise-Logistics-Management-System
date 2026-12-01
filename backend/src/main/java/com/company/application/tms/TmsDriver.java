package com.company.application.tms;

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
@Table(name = "tms_drivers")
public class TmsDriver {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String code;

    @Column(name = "employee_id", nullable = false)
    private UUID employeeId;

    @Column(name = "license_no", nullable = false, length = 64)
    private String licenseNo = "";

    @Enumerated(EnumType.STRING)
    @Column(name = "license_class", nullable = false, length = 32)
    private TmsLicenseClass licenseClass = TmsLicenseClass.B;

    @Column(name = "license_expiry")
    private LocalDate licenseExpiry;

    @Column(name = "medical_expiry")
    private LocalDate medicalExpiry;

    @Column(name = "home_location_id")
    private UUID homeLocationId;

    @Column(name = "max_daily_hours", nullable = false, precision = 5, scale = 2)
    private BigDecimal maxDailyHours = new BigDecimal("9.00");

    @Column(name = "max_weekly_hours", nullable = false, precision = 5, scale = 2)
    private BigDecimal maxWeeklyHours = new BigDecimal("56.00");

    @Column(name = "rest_hours_min", nullable = false, precision = 5, scale = 2)
    private BigDecimal restHoursMin = new BigDecimal("11.00");

    @Enumerated(EnumType.STRING)
    @Column(name = "operational_status", nullable = false, length = 32)
    private TmsDriverOpsStatus operationalStatus = TmsDriverOpsStatus.AVAILABLE;

    @Column(nullable = false)
    private boolean active = true;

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
    public UUID getEmployeeId() { return employeeId; }
    public void setEmployeeId(UUID employeeId) { this.employeeId = employeeId; }
    public String getLicenseNo() { return licenseNo; }
    public void setLicenseNo(String licenseNo) { this.licenseNo = licenseNo; }
    public TmsLicenseClass getLicenseClass() { return licenseClass; }
    public void setLicenseClass(TmsLicenseClass licenseClass) { this.licenseClass = licenseClass; }
    public LocalDate getLicenseExpiry() { return licenseExpiry; }
    public void setLicenseExpiry(LocalDate licenseExpiry) { this.licenseExpiry = licenseExpiry; }
    public LocalDate getMedicalExpiry() { return medicalExpiry; }
    public void setMedicalExpiry(LocalDate medicalExpiry) { this.medicalExpiry = medicalExpiry; }
    public UUID getHomeLocationId() { return homeLocationId; }
    public void setHomeLocationId(UUID homeLocationId) { this.homeLocationId = homeLocationId; }
    public BigDecimal getMaxDailyHours() { return maxDailyHours; }
    public void setMaxDailyHours(BigDecimal maxDailyHours) { this.maxDailyHours = maxDailyHours; }
    public BigDecimal getMaxWeeklyHours() { return maxWeeklyHours; }
    public void setMaxWeeklyHours(BigDecimal maxWeeklyHours) { this.maxWeeklyHours = maxWeeklyHours; }
    public BigDecimal getRestHoursMin() { return restHoursMin; }
    public void setRestHoursMin(BigDecimal restHoursMin) { this.restHoursMin = restHoursMin; }
    public TmsDriverOpsStatus getOperationalStatus() { return operationalStatus; }
    public void setOperationalStatus(TmsDriverOpsStatus operationalStatus) {
        this.operationalStatus = operationalStatus;
    }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
