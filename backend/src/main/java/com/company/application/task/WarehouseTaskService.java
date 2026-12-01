package com.company.application.task;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;
import com.company.application.location.StorageLocation;
import com.company.application.location.WarehouseStructureService;
import com.company.application.logistics.LogisticsRequestProgressSync;
import com.company.application.logistics.LogisticsStockPostingService;
import com.company.application.warehouse.WarehouseService;

@Service
public class WarehouseTaskService {

    private final WarehouseTaskRepository taskRepository;
    private final WarehouseTaskAssignmentRepository assignmentRepository;
    private final WarehouseService warehouseService;
    private final WarehouseStructureService structureService;
    private final EmployeeRepository employeeRepository;
    private final ObjectProvider<LogisticsRequestProgressSync> logisticsProgressSync;
    private final ObjectProvider<LogisticsStockPostingService> logisticsStockPosting;

    public WarehouseTaskService(
            WarehouseTaskRepository taskRepository,
            WarehouseTaskAssignmentRepository assignmentRepository,
            WarehouseService warehouseService,
            WarehouseStructureService structureService,
            EmployeeRepository employeeRepository,
            ObjectProvider<LogisticsRequestProgressSync> logisticsProgressSync,
            ObjectProvider<LogisticsStockPostingService> logisticsStockPosting
    ) {
        this.taskRepository = taskRepository;
        this.assignmentRepository = assignmentRepository;
        this.warehouseService = warehouseService;
        this.structureService = structureService;
        this.employeeRepository = employeeRepository;
        this.logisticsProgressSync = logisticsProgressSync;
        this.logisticsStockPosting = logisticsStockPosting;
    }

    @Transactional(readOnly = true)
    public List<WarehouseTask> search(
            String q,
            UUID warehouseId,
            WarehouseTaskStatus status,
            WarehouseTaskPriority priority,
            WarehouseTaskType taskType,
            UUID assigneeEmployeeId,
            boolean overdueOnly
    ) {
        return taskRepository.search(
                normalizeQ(q),
                warehouseId,
                status,
                priority,
                taskType,
                assigneeEmployeeId,
                overdueOnly,
                Instant.now()
        );
    }

    @Transactional(readOnly = true)
    public WarehouseTask get(UUID id) {
        return taskRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse task not found"));
    }

    @Transactional(readOnly = true)
    public List<WarehouseTaskAssignment> listAssignments(UUID taskId) {
        get(taskId);
        return assignmentRepository.findByTaskIdOrderByAssignedAtDesc(taskId);
    }

    @Transactional
    public WarehouseTask create(
            UUID warehouseId,
            WarehouseTaskType taskType,
            WarehouseTaskPriority priority,
            String title,
            String description,
            String notes,
            Instant dueAt,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference,
            UUID actorUserId
    ) {
        return create(
                warehouseId, taskType, priority, title, description, notes, dueAt, null,
                fromLocationId, toLocationId, zoneId, documentType, documentId, reference,
                null, null, null, actorUserId, null, null);
    }

    @Transactional
    public WarehouseTask create(
            UUID warehouseId,
            WarehouseTaskType taskType,
            WarehouseTaskPriority priority,
            String title,
            String description,
            String notes,
            Instant dueAt,
            Instant scheduledAt,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference,
            UUID productId,
            BigDecimal qty,
            UUID documentLineId,
            UUID actorUserId
    ) {
        return create(
                warehouseId, taskType, priority, title, description, notes, dueAt, scheduledAt,
                fromLocationId, toLocationId, zoneId, documentType, documentId, reference,
                productId, qty, documentLineId, actorUserId, null, null);
    }

    @Transactional
    public WarehouseTask create(
            UUID warehouseId,
            WarehouseTaskType taskType,
            WarehouseTaskPriority priority,
            String title,
            String description,
            String notes,
            Instant dueAt,
            Instant scheduledAt,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference,
            UUID productId,
            BigDecimal qty,
            UUID documentLineId,
            UUID actorUserId,
            UUID toWarehouseIdForLocation,
            UUID teamId
    ) {
        if (taskType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "taskType is required");
        }
        if (title == null || title.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
        }
        warehouseService.requireActive(warehouseId);
        if (toWarehouseIdForLocation != null) {
            warehouseService.requireActive(toWarehouseIdForLocation);
            validateLocationsCrossWarehouse(
                    warehouseId, toWarehouseIdForLocation, fromLocationId, toLocationId, zoneId);
        } else {
            validateLocations(warehouseId, fromLocationId, toLocationId, zoneId);
        }

        WarehouseTask task = new WarehouseTask();
        task.setNumber(nextNumber());
        task.setWarehouseId(warehouseId);
        task.setTaskType(taskType);
        task.setPriority(priority == null ? WarehouseTaskPriority.NORMAL : priority);
        task.setStatus(WarehouseTaskStatus.OPEN);
        task.setTitle(title.trim());
        task.setDescription(blankToEmpty(description));
        task.setNotes(blankToEmpty(notes));
        task.setDueAt(dueAt);
        task.setScheduledAt(scheduledAt);
        task.setFromLocationId(fromLocationId);
        task.setToLocationId(toLocationId);
        task.setZoneId(zoneId);
        task.setDocumentType(blankToNull(documentType));
        task.setDocumentId(documentId);
        task.setReference(blankToNull(reference));
        task.setProductId(productId);
        task.setQty(qty);
        task.setDocumentLineId(documentLineId);
        task.setTeamId(teamId);
        task.setCreatedByUserId(actorUserId);
        return taskRepository.save(task);
    }

    @Transactional
    public WarehouseTask update(
            UUID id,
            WarehouseTaskPriority priority,
            String title,
            String description,
            String notes,
            Instant dueAt,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId,
            String documentType,
            UUID documentId,
            String reference
    ) {
        WarehouseTask task = get(id);
        boolean logisticsInProgress = task.getStatus() == WarehouseTaskStatus.IN_PROGRESS
                && "LOGISTICS_REQUEST".equals(task.getDocumentType());
        if (task.getStatus() != WarehouseTaskStatus.OPEN
                && task.getStatus() != WarehouseTaskStatus.ASSIGNED
                && !logisticsInProgress) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Only OPEN, ASSIGNED, or in-progress logistics tasks can be updated");
        }
        warehouseService.requireActive(task.getWarehouseId());
        if (logisticsInProgress) {
            // Allow fixing from/to bins when stock posting would fail (e.g. BLOCKED destination).
            if (fromLocationId != null) {
                requireLocation(fromLocationId, task.getWarehouseId());
            }
            if (toLocationId != null) {
                // Destination may be in another warehouse for transfers — only check existence.
                structureService.getLocation(toLocationId);
            }
        } else {
            validateLocations(task.getWarehouseId(), fromLocationId, toLocationId, zoneId);
        }
        if (priority != null) {
            task.setPriority(priority);
        }
        if (title != null) {
            if (title.isBlank()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
            }
            task.setTitle(title.trim());
        }
        if (description != null) {
            task.setDescription(blankToEmpty(description));
        }
        if (notes != null) {
            task.setNotes(blankToEmpty(notes));
        }
        task.setDueAt(dueAt);
        if (fromLocationId != null || toLocationId != null || zoneId != null) {
            task.setFromLocationId(fromLocationId);
            task.setToLocationId(toLocationId);
            task.setZoneId(zoneId);
        }
        if (documentType != null) {
            task.setDocumentType(blankToNull(documentType));
        }
        if (documentId != null) {
            task.setDocumentId(documentId);
        }
        if (reference != null) {
            task.setReference(blankToNull(reference));
        }
        return taskRepository.save(task);
    }

    @Transactional
    public WarehouseTask assign(UUID id, UUID employeeId, String reason, UUID actorUserId) {
        return assign(id, employeeId, null, reason, actorUserId);
    }

    @Transactional
    public WarehouseTask assign(UUID id, UUID employeeId, UUID teamId, String reason, UUID actorUserId) {
        WarehouseTask task = get(id);
        if (task.getStatus() != WarehouseTaskStatus.OPEN && task.getStatus() != WarehouseTaskStatus.ASSIGNED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Only OPEN or ASSIGNED tasks can be assigned");
        }
        warehouseService.requireActive(task.getWarehouseId());
        requireEmployeeInWarehouse(employeeId, task.getWarehouseId());
        closeCurrentAssignment(task.getId());
        task.setAssigneeEmployeeId(employeeId);
        if (teamId != null) {
            task.setTeamId(teamId);
        }
        task.setStatus(WarehouseTaskStatus.ASSIGNED);
        taskRepository.save(task);
        insertAssignment(task.getId(), employeeId, reason, actorUserId);
        return task;
    }

    @Transactional
    public WarehouseTask reassign(UUID id, UUID employeeId, String reason, UUID actorUserId) {
        return reassign(id, employeeId, null, reason, actorUserId);
    }

    @Transactional
    public WarehouseTask reassign(UUID id, UUID employeeId, UUID teamId, String reason, UUID actorUserId) {
        WarehouseTask task = get(id);
        if (task.getStatus() != WarehouseTaskStatus.ASSIGNED
                && task.getStatus() != WarehouseTaskStatus.IN_PROGRESS) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Only ASSIGNED or IN_PROGRESS tasks can be reassigned");
        }
        warehouseService.requireActive(task.getWarehouseId());
        requireEmployeeInWarehouse(employeeId, task.getWarehouseId());
        if (employeeId.equals(task.getAssigneeEmployeeId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee is already assigned");
        }
        closeCurrentAssignment(task.getId());
        task.setAssigneeEmployeeId(employeeId);
        if (teamId != null) {
            task.setTeamId(teamId);
        }
        if (task.getStatus() != WarehouseTaskStatus.IN_PROGRESS) {
            task.setStatus(WarehouseTaskStatus.ASSIGNED);
        }
        taskRepository.save(task);
        insertAssignment(task.getId(), employeeId, reason, actorUserId);
        return task;
    }

    @Transactional
    public WarehouseTask start(UUID id, UUID actorUserId) {
        WarehouseTask task = get(id);
        if (task.getStatus() != WarehouseTaskStatus.ASSIGNED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only ASSIGNED tasks can be started");
        }
        if (task.getAssigneeEmployeeId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Task has no assignee");
        }
        Instant now = Instant.now();
        if (task.getScheduledAt() != null && task.getScheduledAt().isAfter(now)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Task cannot start before scheduled time " + task.getScheduledAt());
        }
        warehouseService.requireActive(task.getWarehouseId());
        task.setStatus(WarehouseTaskStatus.IN_PROGRESS);
        task.setStartedAt(now);
        WarehouseTask saved = taskRepository.save(task);
        LogisticsRequestProgressSync sync = logisticsProgressSync.getIfAvailable();
        if (sync != null) {
            sync.onLinkedTaskStarted(saved.getDocumentType(), saved.getDocumentId());
        }
        return saved;
    }

    @Transactional
    public WarehouseTask complete(UUID id, UUID actorUserId) {
        WarehouseTask task = get(id);
        if (task.getStatus() != WarehouseTaskStatus.IN_PROGRESS) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot complete task in status " + task.getStatus()
                            + " — only IN_PROGRESS tasks can be completed");
        }
        warehouseService.requireActive(task.getWarehouseId());
        Instant now = Instant.now();
        task.setStatus(WarehouseTaskStatus.DONE);
        task.setCompletedAt(now);
        task.setCompletedByUserId(actorUserId);
        closeCurrentAssignment(task.getId());
        WarehouseTask saved = taskRepository.save(task);
        LogisticsStockPostingService poster = logisticsStockPosting.getIfAvailable();
        if (poster != null) {
            poster.postForCompletedTask(saved, actorUserId);
        }
        LogisticsRequestProgressSync sync = logisticsProgressSync.getIfAvailable();
        if (sync != null) {
            sync.onLinkedTaskCompleted(saved.getDocumentType(), saved.getDocumentId());
        }
        return saved;
    }

    @Transactional
    public WarehouseTask cancel(UUID id, String cancelReason, UUID actorUserId) {
        WarehouseTask task = get(id);
        if (task.getStatus() == WarehouseTaskStatus.DONE || task.getStatus() == WarehouseTaskStatus.CANCELLED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Terminal tasks cannot be cancelled");
        }
        warehouseService.requireActive(task.getWarehouseId());
        closeCurrentAssignment(task.getId());
        task.setStatus(WarehouseTaskStatus.CANCELLED);
        task.setCancelledAt(Instant.now());
        task.setCancelledByUserId(actorUserId);
        task.setCancelReason(blankToEmpty(cancelReason));
        return taskRepository.save(task);
    }

    private void insertAssignment(UUID taskId, UUID employeeId, String reason, UUID actorUserId) {
        WarehouseTaskAssignment row = new WarehouseTaskAssignment();
        row.setTaskId(taskId);
        row.setEmployeeId(employeeId);
        row.setAssignedByUserId(actorUserId);
        row.setReason(blankToEmpty(reason));
        assignmentRepository.save(row);
    }

    private void closeCurrentAssignment(UUID taskId) {
        assignmentRepository.findFirstByTaskIdAndUnassignedAtIsNullOrderByAssignedAtDesc(taskId)
                .ifPresent(current -> {
                    current.setUnassignedAt(Instant.now());
                    assignmentRepository.save(current);
                });
    }

    private void validateLocations(UUID warehouseId, UUID fromLocationId, UUID toLocationId, UUID zoneId) {
        if (fromLocationId != null) {
            requireLocation(fromLocationId, warehouseId);
        }
        if (toLocationId != null) {
            requireLocation(toLocationId, warehouseId);
        }
        if (zoneId != null) {
            structureService.getZone(zoneId);
        }
    }

    private void validateLocationsCrossWarehouse(
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID fromLocationId,
            UUID toLocationId,
            UUID zoneId
    ) {
        if (fromLocationId != null) {
            requireLocation(fromLocationId, fromWarehouseId);
        }
        if (toLocationId != null) {
            requireLocation(toLocationId, toWarehouseId);
        }
        if (zoneId != null) {
            structureService.getZone(zoneId);
        }
    }

    private StorageLocation requireLocation(UUID locationId, UUID warehouseId) {
        StorageLocation location = structureService.getLocation(locationId);
        if (!location.getWarehouseId().equals(warehouseId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Location does not belong to warehouse");
        }
        return location;
    }

    private Employee requireEmployeeInWarehouse(UUID employeeId, UUID warehouseId) {
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee is not ACTIVE");
        }
        // Cross-warehouse assignment is allowed when a site has no dedicated crew.
        return employee;
    }

    private String nextNumber() {
        long next = taskRepository.findMaxNumberSequence() + 1;
        return String.format(Locale.ROOT, "TSK-%05d", next);
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }
}
