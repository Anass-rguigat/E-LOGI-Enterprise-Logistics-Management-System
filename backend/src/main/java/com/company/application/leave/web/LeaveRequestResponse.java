package com.company.application.leave.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;
import com.company.application.hr.Employee;
import com.company.application.leave.LeaveRequest;
import com.company.application.leave.LeaveStatus;
import com.company.application.leave.LeaveType;

public record LeaveRequestResponse(
        UUID id,
        UUID employeeId,
        String employeeNumber,
        String employeeName,
        LeaveType leaveType,
        LocalDate startDate,
        LocalDate endDate,
        String reason,
        LeaveStatus status,
        String reviewerComment,
        UUID fileId,
        String fileUrl,
        String originalFilename,
        String contentType,
        Long sizeBytes,
        UUID requestedByUserId,
        UUID reviewedByUserId,
        Instant reviewedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static LeaveRequestResponse from(LeaveRequest leave, Employee employee, StoredFile file) {
        String employeeName = null;
        String employeeNumber = null;
        if (employee != null) {
            employeeNumber = employee.getEmployeeNumber();
            employeeName = (employee.getFirstName() + " " + employee.getLastName()).trim();
        }
        return new LeaveRequestResponse(
                leave.getId(),
                leave.getEmployeeId(),
                employeeNumber,
                employeeName,
                leave.getLeaveType(),
                leave.getStartDate(),
                leave.getEndDate(),
                leave.getReason(),
                leave.getStatus(),
                leave.getReviewerComment(),
                leave.getFileId(),
                leave.getFileId() == null ? null : FileStorageService.publicUrl(leave.getFileId()),
                file != null ? file.getOriginalFilename() : null,
                file != null ? file.getContentType() : null,
                file != null ? file.getSizeBytes() : null,
                leave.getRequestedByUserId(),
                leave.getReviewedByUserId(),
                leave.getReviewedAt(),
                leave.getCreatedAt(),
                leave.getUpdatedAt()
        );
    }
}
