package com.company.application.attendance;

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
@Table(name = "attendance_corrections")
public class AttendanceCorrection {

    @Id
    private UUID id;

    @Column(name = "attendance_id", nullable = false)
    private UUID attendanceId;

    @Column(name = "requested_check_in_at")
    private Instant requestedCheckInAt;

    @Column(name = "requested_check_out_at")
    private Instant requestedCheckOutAt;

    @Column(nullable = false, columnDefinition = "text")
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private CorrectionStatus status = CorrectionStatus.PENDING;

    @Column(name = "reviewer_comment", columnDefinition = "text")
    private String reviewerComment;

    @Column(name = "requested_by_user_id", nullable = false)
    private UUID requestedByUserId;

    @Column(name = "reviewed_by_user_id")
    private UUID reviewedByUserId;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "original_check_in_at")
    private Instant originalCheckInAt;

    @Column(name = "original_check_out_at")
    private Instant originalCheckOutAt;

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

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getAttendanceId() {
        return attendanceId;
    }

    public void setAttendanceId(UUID attendanceId) {
        this.attendanceId = attendanceId;
    }

    public Instant getRequestedCheckInAt() {
        return requestedCheckInAt;
    }

    public void setRequestedCheckInAt(Instant requestedCheckInAt) {
        this.requestedCheckInAt = requestedCheckInAt;
    }

    public Instant getRequestedCheckOutAt() {
        return requestedCheckOutAt;
    }

    public void setRequestedCheckOutAt(Instant requestedCheckOutAt) {
        this.requestedCheckOutAt = requestedCheckOutAt;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public CorrectionStatus getStatus() {
        return status;
    }

    public void setStatus(CorrectionStatus status) {
        this.status = status;
    }

    public String getReviewerComment() {
        return reviewerComment;
    }

    public void setReviewerComment(String reviewerComment) {
        this.reviewerComment = reviewerComment;
    }

    public UUID getRequestedByUserId() {
        return requestedByUserId;
    }

    public void setRequestedByUserId(UUID requestedByUserId) {
        this.requestedByUserId = requestedByUserId;
    }

    public UUID getReviewedByUserId() {
        return reviewedByUserId;
    }

    public void setReviewedByUserId(UUID reviewedByUserId) {
        this.reviewedByUserId = reviewedByUserId;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public void setReviewedAt(Instant reviewedAt) {
        this.reviewedAt = reviewedAt;
    }

    public Instant getOriginalCheckInAt() {
        return originalCheckInAt;
    }

    public void setOriginalCheckInAt(Instant originalCheckInAt) {
        this.originalCheckInAt = originalCheckInAt;
    }

    public Instant getOriginalCheckOutAt() {
        return originalCheckOutAt;
    }

    public void setOriginalCheckOutAt(Instant originalCheckOutAt) {
        this.originalCheckOutAt = originalCheckOutAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
