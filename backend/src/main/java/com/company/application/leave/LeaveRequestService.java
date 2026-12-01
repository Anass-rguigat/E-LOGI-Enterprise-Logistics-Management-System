package com.company.application.leave;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.attendance.AttendanceScopeService;
import com.company.application.audit.AuditEventTypes;
import com.company.application.audit.AuditModules;
import com.company.application.audit.AuditOutcome;
import com.company.application.audit.AuditService;
import com.company.application.authorization.PermissionQueryService;
import com.company.application.authorization.Permissions;
import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmployeeService;
import com.company.application.hr.EmploymentStatus;

@Service
public class LeaveRequestService {

    private final LeaveRequestRepository leaveRequestRepository;
    private final EmployeeService employeeService;
    private final EmployeeRepository employeeRepository;
    private final AttendanceScopeService scopeService;
    private final PermissionQueryService permissionQueryService;
    private final FileStorageService fileStorageService;
    private final AuditService auditService;

    public LeaveRequestService(
            LeaveRequestRepository leaveRequestRepository,
            EmployeeService employeeService,
            EmployeeRepository employeeRepository,
            AttendanceScopeService scopeService,
            PermissionQueryService permissionQueryService,
            FileStorageService fileStorageService,
            AuditService auditService
    ) {
        this.leaveRequestRepository = leaveRequestRepository;
        this.employeeService = employeeService;
        this.employeeRepository = employeeRepository;
        this.scopeService = scopeService;
        this.permissionQueryService = permissionQueryService;
        this.fileStorageService = fileStorageService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Page<LeaveRequest> search(
            UUID actorUserId,
            String q,
            LeaveStatus status,
            UUID employeeId,
            LeaveType leaveType,
            LocalDate dateFrom,
            LocalDate dateTo,
            boolean ownOnly,
            Pageable pageable
    ) {
        UUID resolvedEmployeeId = employeeId;
        UUID warehouseId = null;

        if (ownOnly || (!hasManageAccess(actorUserId)
                && permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ_OWN))) {
            Employee own = scopeService.resolveOwnEmployee(actorUserId);
            resolvedEmployeeId = own.getId();
        } else if (!hasManageAccess(actorUserId)) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to list leave requests");
        } else {
            warehouseId = scopeService.scopeWarehouseId(actorUserId);
            if (resolvedEmployeeId != null) {
                scopeService.requireAccess(actorUserId, resolvedEmployeeId);
            }
        }

        return leaveRequestRepository.search(
                normalizeQ(q),
                status,
                resolvedEmployeeId,
                leaveType,
                warehouseId,
                dateFrom,
                dateTo,
                pageable
        );
    }

    @Transactional(readOnly = true)
    public LeaveRequest get(UUID actorUserId, UUID id) {
        LeaveRequest leave = require(id);
        requireCanView(actorUserId, leave.getEmployeeId());
        return leave;
    }

    @Transactional
    public LeaveRequest request(
            UUID actorUserId,
            UUID employeeId,
            LeaveType leaveType,
            LocalDate startDate,
            LocalDate endDate,
            String reason,
            MultipartFile file
    ) {
        UUID targetEmployeeId = resolveTargetEmployeeId(actorUserId, employeeId);
        requireCanRequest(actorUserId, targetEmployeeId);

        if (leaveType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Leave type is required");
        }
        if (startDate == null || endDate == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Start and end dates are required");
        }
        if (endDate.isBefore(startDate)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "End date must be on or after start date");
        }
        if (reason == null || reason.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reason is required");
        }
        if (leaveRequestRepository.existsOverlapping(targetEmployeeId, startDate, endDate, null)) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "An overlapping pending or approved leave already exists"
            );
        }

        LeaveRequest leave = new LeaveRequest();
        leave.setEmployeeId(targetEmployeeId);
        leave.setLeaveType(leaveType);
        leave.setStartDate(startDate);
        leave.setEndDate(endDate);
        leave.setReason(reason.trim());
        leave.setStatus(LeaveStatus.PENDING);
        leave.setRequestedByUserId(actorUserId);

        if (file != null && !file.isEmpty()) {
            StoredFile stored = fileStorageService.storeDocumentOrImage(file);
            leave.setFileId(stored.getId());
        }

        LeaveRequest saved = leaveRequestRepository.save(leave);
        auditService.record(
                AuditEventTypes.LEAVE_REQUEST,
                AuditModules.LEAVE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "leaveId", saved.getId().toString(),
                        "employeeId", targetEmployeeId.toString()
                )
        );
        return saved;
    }

    @Transactional
    public LeaveRequest approve(UUID actorUserId, UUID id, String reviewerComment) {
        LeaveRequest leave = require(id);
        if (leave.getStatus() != LeaveStatus.PENDING) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Leave request is not pending");
        }
        requireCanApprove(actorUserId, leave.getEmployeeId());

        leave.setStatus(LeaveStatus.APPROVED);
        leave.setReviewedByUserId(actorUserId);
        leave.setReviewedAt(Instant.now());
        if (reviewerComment != null && !reviewerComment.isBlank()) {
            leave.setReviewerComment(reviewerComment.trim());
        }

        LocalDate today = LocalDate.now();
        if (!today.isBefore(leave.getStartDate()) && !today.isAfter(leave.getEndDate())) {
            Employee employee = employeeService.get(leave.getEmployeeId());
            if (employee.getEmploymentStatus() == EmploymentStatus.ACTIVE) {
                employee.setEmploymentStatus(EmploymentStatus.ON_LEAVE);
                employeeRepository.save(employee);
            }
        }

        LeaveRequest saved = leaveRequestRepository.save(leave);
        auditService.record(
                AuditEventTypes.LEAVE_APPROVE,
                AuditModules.LEAVE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of("leaveId", saved.getId().toString())
        );
        return saved;
    }

    @Transactional
    public LeaveRequest reject(UUID actorUserId, UUID id, String reviewerComment) {
        LeaveRequest leave = require(id);
        if (leave.getStatus() != LeaveStatus.PENDING) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Leave request is not pending");
        }
        requireCanApprove(actorUserId, leave.getEmployeeId());
        if (reviewerComment == null || reviewerComment.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reviewer comment is required to reject");
        }

        leave.setStatus(LeaveStatus.REJECTED);
        leave.setReviewerComment(reviewerComment.trim());
        leave.setReviewedByUserId(actorUserId);
        leave.setReviewedAt(Instant.now());
        LeaveRequest saved = leaveRequestRepository.save(leave);

        auditService.record(
                AuditEventTypes.LEAVE_REJECT,
                AuditModules.LEAVE,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of("leaveId", saved.getId().toString())
        );
        return saved;
    }

    @Transactional
    public LeaveRequest cancel(UUID actorUserId, UUID id) {
        LeaveRequest leave = require(id);
        if (leave.getStatus() != LeaveStatus.PENDING) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Only pending leave requests can be cancelled");
        }
        Employee own = scopeService.findLinkedEmployee(actorUserId).orElse(null);
        boolean isOwner = own != null && own.getId().equals(leave.getEmployeeId());
        boolean isRequester = leave.getRequestedByUserId().equals(actorUserId);
        if (!isOwner && !isRequester && !hasApproveAccess(actorUserId)) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to cancel this leave request");
        }
        if (!isOwner && !isRequester) {
            requireCanApprove(actorUserId, leave.getEmployeeId());
        }

        leave.setStatus(LeaveStatus.CANCELLED);
        leave.setReviewedByUserId(actorUserId);
        leave.setReviewedAt(Instant.now());
        return leaveRequestRepository.save(leave);
    }

    @Transactional(readOnly = true)
    public StoredFile getFileMeta(UUID fileId) {
        return fileStorageService.get(fileId);
    }

    private LeaveRequest require(UUID id) {
        return leaveRequestRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found"));
    }

    private UUID resolveTargetEmployeeId(UUID actorUserId, UUID employeeId) {
        if (employeeId != null) {
            return employeeId;
        }
        return scopeService.resolveOwnEmployee(actorUserId).getId();
    }

    private void requireCanRequest(UUID actorUserId, UUID employeeId) {
        Employee own = scopeService.findLinkedEmployee(actorUserId).orElse(null);
        boolean forSelf = own != null && own.getId().equals(employeeId);
        if (forSelf) {
            if (!permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_REQUEST)
                    && !permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ_OWN)) {
                throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to request leave");
            }
            return;
        }
        if (!permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_REQUEST)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_APPROVE)) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to request leave for others");
        }
        scopeService.requireAccess(actorUserId, employeeId);
    }

    private void requireCanView(UUID actorUserId, UUID employeeId) {
        Employee own = scopeService.findLinkedEmployee(actorUserId).orElse(null);
        if (own != null && own.getId().equals(employeeId)) {
            if (permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ_OWN)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_REQUEST)
                    || hasManageAccess(actorUserId)) {
                return;
            }
        }
        if (!hasManageAccess(actorUserId)) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to view this leave request");
        }
        scopeService.requireAccess(actorUserId, employeeId);
    }

    private void requireCanApprove(UUID actorUserId, UUID employeeId) {
        if (!hasApproveAccess(actorUserId)) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to review leave requests");
        }
        scopeService.requireAccess(actorUserId, employeeId);
    }

    private boolean hasManageAccess(UUID actorUserId) {
        return permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ)
                || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_APPROVE);
    }

    private boolean hasApproveAccess(UUID actorUserId) {
        return permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_APPROVE);
    }

    private static String normalizeQ(String q) {
        if (q == null) {
            return null;
        }
        String trimmed = q.trim();
        return trimmed.isEmpty() ? null : trimmed.toLowerCase(Locale.ROOT);
    }
}
