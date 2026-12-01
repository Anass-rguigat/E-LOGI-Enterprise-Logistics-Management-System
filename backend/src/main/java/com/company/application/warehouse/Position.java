package com.company.application.warehouse;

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
@Table(name = "positions")
public class Position {

    @Id
    private UUID id;

    @Column(name = "department_id", nullable = false)
    private UUID departmentId;

    @Column(nullable = false, length = 32)
    private String code;

    @Column(nullable = false, length = 200)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private PositionStatus status = PositionStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "job_family", nullable = false, length = 32)
    private JobFamily jobFamily = JobFamily.OPERATIONS;

    @Enumerated(EnumType.STRING)
    @Column(name = "seniority_level", nullable = false, length = 32)
    private SeniorityLevel seniorityLevel = SeniorityLevel.STANDARD;

    @Column(name = "is_supervisory", nullable = false)
    private boolean supervisory;

    @Column(name = "requires_forklift_certification", nullable = false)
    private boolean requiresForkliftCertification;

    @Column(name = "requires_hazmat_training", nullable = false)
    private boolean requiresHazmatTraining;

    @Column(name = "headcount_planned")
    private Integer headcountPlanned;

    @Enumerated(EnumType.STRING)
    @Column(name = "shift_pattern", nullable = false, length = 32)
    private ShiftPattern shiftPattern = ShiftPattern.DAY;

    @Column(nullable = false, columnDefinition = "text")
    private String description = "";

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

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getDepartmentId() {
        return departmentId;
    }

    public void setDepartmentId(UUID departmentId) {
        this.departmentId = departmentId;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public PositionStatus getStatus() {
        return status;
    }

    public void setStatus(PositionStatus status) {
        this.status = status;
    }

    public JobFamily getJobFamily() {
        return jobFamily;
    }

    public void setJobFamily(JobFamily jobFamily) {
        this.jobFamily = jobFamily;
    }

    public SeniorityLevel getSeniorityLevel() {
        return seniorityLevel;
    }

    public void setSeniorityLevel(SeniorityLevel seniorityLevel) {
        this.seniorityLevel = seniorityLevel;
    }

    public boolean isSupervisory() {
        return supervisory;
    }

    public void setSupervisory(boolean supervisory) {
        this.supervisory = supervisory;
    }

    public boolean isRequiresForkliftCertification() {
        return requiresForkliftCertification;
    }

    public void setRequiresForkliftCertification(boolean requiresForkliftCertification) {
        this.requiresForkliftCertification = requiresForkliftCertification;
    }

    public boolean isRequiresHazmatTraining() {
        return requiresHazmatTraining;
    }

    public void setRequiresHazmatTraining(boolean requiresHazmatTraining) {
        this.requiresHazmatTraining = requiresHazmatTraining;
    }

    public Integer getHeadcountPlanned() {
        return headcountPlanned;
    }

    public void setHeadcountPlanned(Integer headcountPlanned) {
        this.headcountPlanned = headcountPlanned;
    }

    public ShiftPattern getShiftPattern() {
        return shiftPattern;
    }

    public void setShiftPattern(ShiftPattern shiftPattern) {
        this.shiftPattern = shiftPattern;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public Instant getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(Instant deletedAt) {
        this.deletedAt = deletedAt;
    }
}
