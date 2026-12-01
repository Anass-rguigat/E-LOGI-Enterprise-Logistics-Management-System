package com.company.application.logistics;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.audit.AuditEventTypes;
import com.company.application.audit.AuditModules;
import com.company.application.audit.AuditOutcome;
import com.company.application.audit.AuditService;
import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.email.EmailOutboxService;
import com.company.application.email.EmailTemplateCode;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;
import com.company.application.inventory.StockBalance;
import com.company.application.inventory.StockBalanceRepository;
import com.company.application.product.Product;
import com.company.application.product.ProductRepository;
import com.company.application.task.WarehouseTask;
import com.company.application.task.WarehouseTaskPriority;
import com.company.application.task.WarehouseTaskRepository;
import com.company.application.task.WarehouseTaskService;
import com.company.application.task.WarehouseTaskStatus;
import com.company.application.task.WarehouseTaskType;
import com.company.application.location.LocationStatus;
import com.company.application.location.StorageLocation;
import com.company.application.location.WarehouseStructureService;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentService;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseService;

@Service
public class LogisticsRequestService implements LogisticsRequestProgressSync {

    public static final String DOCUMENT_TYPE = "LOGISTICS_REQUEST";
    private static final double CAPACITY_HOURS_PER_PERSON = 8.0;
    private static final double HOURS_PER_LINE = 0.5;

    private final LogisticsRequestRepository requestRepository;
    private final LogisticsRequestLineRepository lineRepository;
    private final LogisticsIncidentRepository incidentRepository;
    private final LogisticsRequestEventRepository eventRepository;
    private final LogisticsTeamService teamService;
    private final LogisticsTeamMemberRepository memberRepository;
    private final WarehouseService warehouseService;
    private final DepartmentService departmentService;
    private final WarehouseStructureService structureService;
    private final ProductRepository productRepository;
    private final StockBalanceRepository balanceRepository;
    private final EmployeeRepository employeeRepository;
    private final WarehouseTaskService taskService;
    private final WarehouseTaskRepository taskRepository;
    private final AuditService auditService;
    private final EmailOutboxService emailOutboxService;

    public LogisticsRequestService(
            LogisticsRequestRepository requestRepository,
            LogisticsRequestLineRepository lineRepository,
            LogisticsIncidentRepository incidentRepository,
            LogisticsRequestEventRepository eventRepository,
            LogisticsTeamService teamService,
            LogisticsTeamMemberRepository memberRepository,
            WarehouseService warehouseService,
            DepartmentService departmentService,
            WarehouseStructureService structureService,
            ProductRepository productRepository,
            StockBalanceRepository balanceRepository,
            EmployeeRepository employeeRepository,
            WarehouseTaskService taskService,
            WarehouseTaskRepository taskRepository,
            AuditService auditService,
            EmailOutboxService emailOutboxService
    ) {
        this.requestRepository = requestRepository;
        this.lineRepository = lineRepository;
        this.incidentRepository = incidentRepository;
        this.eventRepository = eventRepository;
        this.teamService = teamService;
        this.memberRepository = memberRepository;
        this.warehouseService = warehouseService;
        this.departmentService = departmentService;
        this.structureService = structureService;
        this.productRepository = productRepository;
        this.balanceRepository = balanceRepository;
        this.employeeRepository = employeeRepository;
        this.taskService = taskService;
        this.taskRepository = taskRepository;
        this.auditService = auditService;
        this.emailOutboxService = emailOutboxService;
    }

    @Transactional(readOnly = true)
    public List<LogisticsRequest> search(
            String q,
            UUID warehouseId,
            LogisticsRequestStatus status,
            LogisticsRequestType requestType,
            WarehouseTaskPriority priority,
            UUID teamId
    ) {
        return requestRepository.search(normalizeQ(q), warehouseId, status, requestType, priority, teamId);
    }

    @Transactional(readOnly = true)
    public List<LogisticsRequest> plan(UUID warehouseId, Instant from, Instant to) {
        if (from == null || to == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to are required");
        }
        if (!to.isAfter(from)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "to must be after from");
        }
        return requestRepository.findPlan(warehouseId, from, to);
    }

    @Transactional(readOnly = true)
    public LogisticsRequest get(UUID id) {
        return requestRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Logistics request not found"));
    }

    @Transactional(readOnly = true)
    public List<LogisticsRequestLine> listLines(UUID requestId) {
        get(requestId);
        return lineRepository.findByRequestIdOrderByLineNoAsc(requestId);
    }

    @Transactional(readOnly = true)
    public List<WarehouseTask> listLinkedTasks(UUID requestId) {
        get(requestId);
        return taskRepository.findByDocumentTypeAndDocumentIdAndDeletedAtIsNullOrderByCreatedAtAsc(
                DOCUMENT_TYPE, requestId);
    }

    @Transactional(readOnly = true)
    public List<LogisticsIncident> listIncidents(UUID requestId) {
        get(requestId);
        return incidentRepository.findByRequestIdOrderByCreatedAtDesc(requestId);
    }

    @Transactional(readOnly = true)
    public List<LogisticsRequestEvent> timeline(UUID requestId) {
        get(requestId);
        return eventRepository.findByRequestIdOrderByCreatedAtAsc(requestId);
    }

    @Transactional(readOnly = true)
    public List<LogisticsRequest> listDelayed(UUID warehouseId) {
        return requestRepository.findDelayed(warehouseId, Instant.now());
    }

    @Transactional(readOnly = true)
    public LogisticsDashboard dashboard(UUID warehouseId) {
        Instant now = Instant.now();
        long draft = countStatus(warehouseId, LogisticsRequestStatus.DRAFT);
        long validated = countStatus(warehouseId, LogisticsRequestStatus.VALIDATED);
        long approved = countStatus(warehouseId, LogisticsRequestStatus.APPROVED);
        long inProgress = countStatus(warehouseId, LogisticsRequestStatus.IN_PROGRESS);
        long awaitingValidation = countStatus(warehouseId, LogisticsRequestStatus.AWAITING_VALIDATION);
        long completed = countStatus(warehouseId, LogisticsRequestStatus.COMPLETED);
        long cancelled = countStatus(warehouseId, LogisticsRequestStatus.CANCELLED);
        long delayed = requestRepository.countDelayed(warehouseId, now);
        long openIncidents = incidentRepository.countOpenByWarehouse(warehouseId);

        Map<UUID, MutableLoad> teamAcc = new HashMap<>();
        Map<UUID, MutableLoad> empAcc = new HashMap<>();
        for (LogisticsRequest open : requestRepository.findOpenWorkload(warehouseId)) {
            double hours = estimateWorkloadHours(open);
            if (open.getTeamId() != null) {
                teamAcc.computeIfAbsent(open.getTeamId(), id -> new MutableLoad()).add(hours);
            }
            if (open.getAssigneeEmployeeId() != null) {
                empAcc.computeIfAbsent(open.getAssigneeEmployeeId(), id -> new MutableLoad()).add(hours);
            }
        }
        List<TeamLoad> teamLoads = new ArrayList<>();
        for (Map.Entry<UUID, MutableLoad> e : teamAcc.entrySet()) {
            int members = memberRepository.findByTeamIdOrderByCreatedAtAsc(e.getKey()).size();
            double capacity = Math.max(1, members) * CAPACITY_HOURS_PER_PERSON;
            teamLoads.add(new TeamLoad(
                    e.getKey(),
                    e.getValue().openCount,
                    roundHours(e.getValue().estimatedHours),
                    roundHours(capacity),
                    utilizationPercent(e.getValue().estimatedHours, capacity)
            ));
        }
        teamLoads.sort((a, b) -> Double.compare(b.estimatedHours(), a.estimatedHours()));
        List<EmployeeLoad> employeeLoads = new ArrayList<>();
        for (Map.Entry<UUID, MutableLoad> e : empAcc.entrySet()) {
            employeeLoads.add(new EmployeeLoad(
                    e.getKey(),
                    e.getValue().openCount,
                    roundHours(e.getValue().estimatedHours),
                    CAPACITY_HOURS_PER_PERSON,
                    utilizationPercent(e.getValue().estimatedHours, CAPACITY_HOURS_PER_PERSON)
            ));
        }
        employeeLoads.sort((a, b) -> Double.compare(b.estimatedHours(), a.estimatedHours()));
        return new LogisticsDashboard(
                warehouseId,
                draft,
                validated,
                approved,
                inProgress,
                awaitingValidation,
                completed,
                cancelled,
                delayed,
                openIncidents,
                teamLoads,
                employeeLoads
        );
    }

    @Transactional
    public LogisticsRequest create(
            LogisticsRequestType requestType,
            WarehouseTaskPriority priority,
            String title,
            String notes,
            UUID warehouseId,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID departmentId,
            UUID fromLocationId,
            UUID toLocationId,
            Instant scheduledAt,
            Instant dueAt,
            UUID actorUserId
    ) {
        if (requestType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "requestType is required");
        }
        if (title == null || title.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
        }
        warehouseService.requireActive(warehouseId);
        validateTypeFields(requestType, warehouseId, fromWarehouseId, toWarehouseId, departmentId);
        requireDistinctLocations(fromLocationId, toLocationId);

        LogisticsRequest request = new LogisticsRequest();
        request.setNumber(nextRequestNumber());
        request.setRequestType(requestType);
        request.setPriority(priority == null ? WarehouseTaskPriority.NORMAL : priority);
        request.setStatus(LogisticsRequestStatus.DRAFT);
        request.setTitle(title.trim());
        request.setNotes(blankToEmpty(notes));
        request.setReference(request.getNumber());
        request.setWarehouseId(warehouseId);
        request.setFromWarehouseId(fromWarehouseId);
        request.setToWarehouseId(toWarehouseId);
        request.setDepartmentId(departmentId);
        request.setFromLocationId(fromLocationId);
        request.setToLocationId(toLocationId);
        request.setScheduledAt(scheduledAt);
        request.setDueAt(dueAt);
        request.setCreatedByUserId(actorUserId);
        LogisticsRequest saved = requestRepository.save(request);
        appendEvent(saved.getId(), LogisticsRequestEventType.CREATED, "Request created", actorUserId, Map.of(
                "number", saved.getNumber(),
                "requestType", saved.getRequestType().name()
        ));
        audit(AuditEventTypes.LOGISTICS_REQUEST_CREATE, actorUserId, saved);
        return saved;
    }

    @Transactional
    public LogisticsRequest updateDraft(
            UUID id,
            WarehouseTaskPriority priority,
            String title,
            String notes,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID departmentId,
            UUID fromLocationId,
            UUID toLocationId,
            Instant scheduledAt,
            Instant dueAt
    ) {
        LogisticsRequest request = get(id);
        requireStatus(request, LogisticsRequestStatus.DRAFT);
        warehouseService.requireActive(request.getWarehouseId());
        if (priority != null) {
            request.setPriority(priority);
        }
        if (title != null) {
            if (title.isBlank()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
            }
            request.setTitle(title.trim());
        }
        if (notes != null) {
            request.setNotes(blankToEmpty(notes));
        }
        if (fromWarehouseId != null || toWarehouseId != null || departmentId != null) {
            UUID fromWh = fromWarehouseId != null ? fromWarehouseId : request.getFromWarehouseId();
            UUID toWh = toWarehouseId != null ? toWarehouseId : request.getToWarehouseId();
            UUID dept = departmentId != null ? departmentId : request.getDepartmentId();
            validateTypeFields(request.getRequestType(), request.getWarehouseId(), fromWh, toWh, dept);
            request.setFromWarehouseId(fromWh);
            request.setToWarehouseId(toWh);
            request.setDepartmentId(dept);
        }
        requireDistinctLocations(fromLocationId, toLocationId);
        request.setFromLocationId(fromLocationId);
        request.setToLocationId(toLocationId);
        request.setScheduledAt(scheduledAt);
        request.setDueAt(dueAt);
        return requestRepository.save(request);
    }

    @Transactional
    public LogisticsRequestLine addLine(
            UUID requestId,
            UUID productId,
            BigDecimal qty,
            String lotHint,
            String serialHint,
            UUID fromLocationId,
            UUID toLocationId,
            String notes
    ) {
        LogisticsRequest request = get(requestId);
        requireStatus(request, LogisticsRequestStatus.DRAFT);
        productRepository.findByIdAndDeletedAtIsNull(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        if (qty == null || qty.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qty must be > 0");
        }
        UUID effectiveFrom = fromLocationId != null ? fromLocationId : request.getFromLocationId();
        UUID effectiveTo = toLocationId != null ? toLocationId : request.getToLocationId();
        if (effectiveFrom != null && effectiveTo != null && effectiveFrom.equals(effectiveTo)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "From and to locations must differ — pick a different destination bin");
        }
        LogisticsRequestLine line = new LogisticsRequestLine();
        line.setRequestId(requestId);
        line.setLineNo(lineRepository.findMaxLineNo(requestId) + 1);
        line.setProductId(productId);
        line.setQty(qty);
        line.setLotHint(blankToNull(lotHint));
        line.setSerialHint(blankToNull(serialHint));
        line.setFromLocationId(fromLocationId);
        line.setToLocationId(toLocationId);
        line.setNotes(blankToEmpty(notes));
        return lineRepository.save(line);
    }

    @Transactional
    public void removeLine(UUID requestId, UUID lineId) {
        LogisticsRequest request = get(requestId);
        requireStatus(request, LogisticsRequestStatus.DRAFT);
        LogisticsRequestLine line = lineRepository.findByIdAndRequestId(lineId, requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Line not found"));
        lineRepository.delete(line);
    }

    @Transactional
    public LogisticsRequest validate(UUID id, UUID actorUserId) {
        LogisticsRequest request = get(id);
        requireStatus(request, LogisticsRequestStatus.DRAFT);
        warehouseService.requireActive(request.getWarehouseId());
        validateTypeFields(
                request.getRequestType(),
                request.getWarehouseId(),
                request.getFromWarehouseId(),
                request.getToWarehouseId(),
                request.getDepartmentId()
        );
        requireExecutableCargo(request);
        requireCrew(request);
        if (request.getScheduledAt() == null || request.getDueAt() == null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "scheduledAt and dueAt are required before validate");
        }
        if (request.getDueAt().isBefore(request.getScheduledAt())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "dueAt must be on or after scheduledAt");
        }
        request.setStatus(LogisticsRequestStatus.VALIDATED);
        request.setValidatedAt(Instant.now());
        request.setValidatedByUserId(actorUserId);
        LogisticsRequest saved = requestRepository.save(request);
        appendEvent(id, LogisticsRequestEventType.VALIDATED, "Request validated", actorUserId, Map.of());
        audit(AuditEventTypes.LOGISTICS_REQUEST_VALIDATE, actorUserId, saved);
        return saved;
    }

    @Transactional
    public LogisticsRequest approve(UUID id, UUID actorUserId) {
        LogisticsRequest request = get(id);
        requireStatus(request, LogisticsRequestStatus.VALIDATED);
        warehouseService.requireActive(request.getWarehouseId());
        requireExecutableCargo(request);
        requireCrew(request);

        Instant now = Instant.now();
        request.setStatus(LogisticsRequestStatus.APPROVED);
        request.setApprovedAt(now);
        request.setApprovedByUserId(actorUserId);

        boolean deferSpawn = request.getScheduledAt() != null && request.getScheduledAt().isAfter(now);
        if (deferSpawn) {
            appendEvent(
                    id,
                    LogisticsRequestEventType.SCHEDULED_SPAWN_PENDING,
                    "Approved — tasks will spawn at " + request.getScheduledAt(),
                    actorUserId,
                    Map.of("scheduledAt", request.getScheduledAt().toString())
            );
        } else {
            spawnTasksAndAssign(request, actorUserId);
        }

        LogisticsRequest saved = requestRepository.save(request);
        appendEvent(id, LogisticsRequestEventType.APPROVED, "Request approved", actorUserId, Map.of(
                "tasksSpawned", String.valueOf(!deferSpawn)
        ));
        audit(AuditEventTypes.LOGISTICS_REQUEST_APPROVE, actorUserId, saved);
        return saved;
    }

    /**
     * Spawns warehouse tasks for approved requests whose schedule window has opened.
     */
    @Transactional
    public int spawnReadyRequests() {
        Instant now = Instant.now();
        int spawned = 0;
        for (LogisticsRequest request : requestRepository.findReadyToSpawn(now)) {
            spawnTasksAndAssign(request, request.getApprovedByUserId());
            requestRepository.save(request);
            spawned++;
        }
        return spawned;
    }

    @Transactional
    public int notifyDelayedRequests() {
        Instant now = Instant.now();
        int notified = 0;
        for (LogisticsRequest request : requestRepository.findDelayedUnnotified(now)) {
            notifyDelay(request);
            request.setDelayNotifiedAt(now);
            requestRepository.save(request);
            appendEvent(
                    request.getId(),
                    LogisticsRequestEventType.DELAY_NOTIFIED,
                    "Delay notification sent",
                    null,
                    Map.of("dueAt", request.getDueAt().toString())
            );
            notified++;
        }
        return notified;
    }

    @Transactional
    public LogisticsRequest assign(UUID id, UUID employeeId, UUID teamId, UUID actorUserId) {
        LogisticsRequest request = get(id);
        if (request.getStatus() != LogisticsRequestStatus.APPROVED
                && request.getStatus() != LogisticsRequestStatus.IN_PROGRESS
                && request.getStatus() != LogisticsRequestStatus.VALIDATED
                && request.getStatus() != LogisticsRequestStatus.DRAFT) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Request cannot be assigned in status " + request.getStatus());
        }
        if (teamId != null) {
            LogisticsTeam team = teamService.get(teamId);
            if (!team.isActive()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Team is inactive");
            }
            request.setTeamId(teamId);
        }
        if (employeeId != null) {
            requireEmployeeActive(employeeId);
            request.setAssigneeEmployeeId(employeeId);
            syncTaskAssignees(id, employeeId, actorUserId);
        } else if (teamId != null
                && (request.getStatus() == LogisticsRequestStatus.APPROVED
                || request.getStatus() == LogisticsRequestStatus.IN_PROGRESS)) {
            List<WarehouseTask> tasks = listLinkedTasks(id);
            UUID first = null;
            for (WarehouseTask task : tasks) {
                if (task.getStatus() == WarehouseTaskStatus.OPEN
                        || task.getStatus() == WarehouseTaskStatus.ASSIGNED
                        || task.getStatus() == WarehouseTaskStatus.IN_PROGRESS) {
                    UUID next = teamService.pickNextAssignee(teamId);
                    if (next == null) {
                        break;
                    }
                    if (first == null) {
                        first = next;
                    }
                    if (task.getStatus() == WarehouseTaskStatus.OPEN) {
                        taskService.assign(task.getId(), next, "Logistics team round-robin", actorUserId);
                    } else if (!next.equals(task.getAssigneeEmployeeId())) {
                        taskService.reassign(task.getId(), next, "Logistics team round-robin", actorUserId);
                    }
                }
            }
            if (first != null) {
                request.setAssigneeEmployeeId(first);
            }
        }
        LogisticsRequest saved = requestRepository.save(request);
        appendEvent(id, LogisticsRequestEventType.ASSIGNED, "Assignment updated", actorUserId, Map.of(
                "employeeId", String.valueOf(request.getAssigneeEmployeeId()),
                "teamId", String.valueOf(request.getTeamId())
        ));
        audit(AuditEventTypes.LOGISTICS_REQUEST_ASSIGN, actorUserId, saved);
        return saved;
    }

    @Transactional
    public LogisticsRequest complete(UUID id) {
        return confirmExecution(id, null);
    }

    /** Post-execution validation: tasks done → COMPLETED. */
    @Transactional
    public LogisticsRequest confirmExecution(UUID id, UUID actorUserId) {
        LogisticsRequest request = get(id);
        if (request.getStatus() != LogisticsRequestStatus.AWAITING_VALIDATION
                && request.getStatus() != LogisticsRequestStatus.APPROVED
                && request.getStatus() != LogisticsRequestStatus.IN_PROGRESS) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Only AWAITING_VALIDATION (or finished tasks) can be confirmed");
        }
        List<WarehouseTask> tasks = listLinkedTasks(id);
        for (WarehouseTask task : tasks) {
            if (task.getStatus() != WarehouseTaskStatus.DONE
                    && task.getStatus() != WarehouseTaskStatus.CANCELLED) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "All linked tasks must be DONE or CANCELLED before confirming execution");
            }
        }
        boolean anyDone = tasks.stream().anyMatch(t -> t.getStatus() == WarehouseTaskStatus.DONE);
        if (!tasks.isEmpty() && !anyDone) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "At least one linked task must be DONE");
        }
        if (request.getStatus() != LogisticsRequestStatus.AWAITING_VALIDATION) {
            request.setStatus(LogisticsRequestStatus.AWAITING_VALIDATION);
            requestRepository.save(request);
            appendEvent(
                    id,
                    LogisticsRequestEventType.AWAITING_VALIDATION,
                    "Execution finished — awaiting validation",
                    actorUserId,
                    Map.of()
            );
        }
        request.setStatus(LogisticsRequestStatus.COMPLETED);
        request.setCompletedAt(Instant.now());
        LogisticsRequest saved = requestRepository.save(request);
        appendEvent(
                id,
                LogisticsRequestEventType.EXECUTION_VALIDATED,
                "Execution validated and request completed",
                actorUserId,
                Map.of()
        );
        appendEvent(id, LogisticsRequestEventType.COMPLETED, "Request completed", actorUserId, Map.of());
        audit(AuditEventTypes.LOGISTICS_REQUEST_COMPLETE, actorUserId, saved);
        return saved;
    }

    @Transactional(readOnly = true)
    public TaskProgress progressFor(UUID requestId) {
        List<WarehouseTask> tasks = listLinkedTasks(requestId);
        long total = tasks.size();
        long done = tasks.stream().filter(t -> t.getStatus() == WarehouseTaskStatus.DONE).count();
        long cancelled = tasks.stream().filter(t -> t.getStatus() == WarehouseTaskStatus.CANCELLED).count();
        long activeDenom = total - cancelled;
        int percent = activeDenom <= 0 ? 0 : (int) Math.round((done * 100.0) / activeDenom);
        return new TaskProgress(total, done, cancelled, percent);
    }

    @Transactional(readOnly = true)
    public List<LogisticsHistoryRow> searchHistory(
            UUID warehouseId,
            Instant from,
            Instant to,
            String eventType,
            String q,
            int limit
    ) {
        int size = Math.min(Math.max(limit, 1), 500);
        Instant fromTs = from != null ? from : Instant.EPOCH;
        Instant toTs = to != null ? to : Instant.parse("9999-12-31T23:59:59Z");
        String typeFilter = blankToNull(eventType) == null ? "" : eventType.trim();
        String qFilter = normalizeQ(q) == null ? "" : normalizeQ(q);
        return eventRepository.searchHistory(
                warehouseId,
                fromTs,
                toTs,
                typeFilter,
                qFilter,
                PageRequest.of(0, size)
        );
    }

    @Transactional
    public LogisticsRequest cancel(UUID id, String reason, UUID actorUserId) {
        LogisticsRequest request = get(id);
        if (request.getStatus() == LogisticsRequestStatus.COMPLETED
                || request.getStatus() == LogisticsRequestStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Terminal requests cannot be cancelled");
        }
        for (WarehouseTask task : listLinkedTasks(id)) {
            if (task.getStatus() != WarehouseTaskStatus.DONE
                    && task.getStatus() != WarehouseTaskStatus.CANCELLED) {
                taskService.cancel(task.getId(), "Parent logistics request cancelled", actorUserId);
            }
        }
        request.setStatus(LogisticsRequestStatus.CANCELLED);
        request.setCancelledAt(Instant.now());
        request.setCancelledByUserId(actorUserId);
        request.setCancelReason(blankToEmpty(reason));
        LogisticsRequest saved = requestRepository.save(request);
        appendEvent(id, LogisticsRequestEventType.CANCELLED, "Request cancelled", actorUserId, Map.of(
                "reason", blankToEmpty(reason)
        ));
        audit(AuditEventTypes.LOGISTICS_REQUEST_CANCEL, actorUserId, saved);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<LogisticsIncident> searchIncidents(
            String q,
            UUID warehouseId,
            LogisticsIncidentStatus status,
            LogisticsIncidentSeverity severity
    ) {
        return incidentRepository.search(normalizeQ(q), warehouseId, status, severity);
    }

    @Transactional(readOnly = true)
    public LogisticsIncident getIncident(UUID incidentId) {
        return incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));
    }

    @Transactional
    public LogisticsIncident reportIncident(
            UUID requestId,
            LogisticsIncidentSeverity severity,
            String title,
            String description,
            UUID assigneeEmployeeId,
            UUID actorUserId
    ) {
        get(requestId);
        if (title == null || title.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
        }
        LogisticsIncident incident = new LogisticsIncident();
        incident.setRequestId(requestId);
        incident.setNumber(nextIncidentNumber());
        incident.setSeverity(severity == null ? LogisticsIncidentSeverity.MEDIUM : severity);
        incident.setStatus(LogisticsIncidentStatus.OPEN);
        incident.setTitle(title.trim());
        incident.setDescription(blankToEmpty(description));
        incident.setReportedByUserId(actorUserId);
        if (assigneeEmployeeId != null) {
            requireEmployeeActive(assigneeEmployeeId);
            incident.setAssigneeEmployeeId(assigneeEmployeeId);
        }
        LogisticsIncident saved = incidentRepository.save(incident);
        appendEvent(requestId, LogisticsRequestEventType.INCIDENT_REPORTED, "Incident " + saved.getNumber(),
                actorUserId, Map.of("incidentId", saved.getId().toString()));
        return saved;
    }

    @Transactional
    public LogisticsIncident assignIncident(
            UUID incidentId,
            UUID employeeId,
            UUID actorUserId
    ) {
        LogisticsIncident incident = getIncident(incidentId);
        if (incident.getStatus() == LogisticsIncidentStatus.RESOLVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Resolved incidents cannot be assigned");
        }
        requireEmployeeActive(employeeId);
        incident.setAssigneeEmployeeId(employeeId);
        LogisticsIncident saved = incidentRepository.save(incident);
        appendEvent(
                incident.getRequestId(),
                LogisticsRequestEventType.INCIDENT_ASSIGNED,
                "Incident " + saved.getNumber() + " assigned",
                actorUserId,
                Map.of("incidentId", saved.getId().toString(), "employeeId", employeeId.toString())
        );
        return saved;
    }

    @Transactional
    public LogisticsIncident escalateIncident(
            UUID incidentId,
            String reason,
            UUID actorUserId
    ) {
        LogisticsIncident incident = getIncident(incidentId);
        if (incident.getStatus() == LogisticsIncidentStatus.RESOLVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Resolved incidents cannot be escalated");
        }
        if (incident.getStatus() == LogisticsIncidentStatus.ESCALATED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Incident is already escalated");
        }
        incident.setStatus(LogisticsIncidentStatus.ESCALATED);
        incident.setEscalatedAt(Instant.now());
        incident.setEscalatedByUserId(actorUserId);
        incident.setEscalateReason(blankToEmpty(reason));
        if (incident.getSeverity() == LogisticsIncidentSeverity.LOW
                || incident.getSeverity() == LogisticsIncidentSeverity.MEDIUM) {
            incident.setSeverity(LogisticsIncidentSeverity.HIGH);
        } else if (incident.getSeverity() == LogisticsIncidentSeverity.HIGH) {
            incident.setSeverity(LogisticsIncidentSeverity.CRITICAL);
        }
        LogisticsIncident saved = incidentRepository.save(incident);
        appendEvent(
                incident.getRequestId(),
                LogisticsRequestEventType.INCIDENT_ESCALATED,
                "Incident " + saved.getNumber() + " escalated",
                actorUserId,
                Map.of("incidentId", saved.getId().toString())
        );
        return saved;
    }

    @Transactional
    public LogisticsIncident resolveIncident(
            UUID requestId,
            UUID incidentId,
            String resolutionNotes,
            UUID actorUserId
    ) {
        LogisticsIncident incident = incidentRepository.findByIdAndRequestId(incidentId, requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));
        if (incident.getStatus() == LogisticsIncidentStatus.RESOLVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Incident already resolved");
        }
        incident.setStatus(LogisticsIncidentStatus.RESOLVED);
        incident.setResolvedAt(Instant.now());
        incident.setResolvedByUserId(actorUserId);
        incident.setResolutionNotes(blankToEmpty(resolutionNotes));
        LogisticsIncident saved = incidentRepository.save(incident);
        appendEvent(requestId, LogisticsRequestEventType.INCIDENT_RESOLVED, "Incident " + saved.getNumber() + " resolved",
                actorUserId, Map.of("incidentId", saved.getId().toString()));
        return saved;
    }

    @Transactional
    public LogisticsIncident resolveIncidentById(
            UUID incidentId,
            String resolutionNotes,
            UUID actorUserId
    ) {
        LogisticsIncident incident = getIncident(incidentId);
        return resolveIncident(incident.getRequestId(), incidentId, resolutionNotes, actorUserId);
    }

    @Transactional
    public LogisticsRequest reschedule(UUID id, Instant scheduledAt, Instant dueAt, UUID actorUserId) {
        LogisticsRequest request = get(id);
        if (request.getStatus() == LogisticsRequestStatus.COMPLETED
                || request.getStatus() == LogisticsRequestStatus.CANCELLED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Terminal requests cannot be rescheduled");
        }
        if (scheduledAt == null || dueAt == null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "scheduledAt and dueAt are required");
        }
        if (dueAt.isBefore(scheduledAt)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "dueAt must be on or after scheduledAt");
        }
        request.setScheduledAt(scheduledAt);
        request.setDueAt(dueAt);
        LogisticsRequest saved = requestRepository.save(request);
        for (WarehouseTask task : listLinkedTasks(id)) {
            if (task.getStatus() != WarehouseTaskStatus.DONE
                    && task.getStatus() != WarehouseTaskStatus.CANCELLED) {
                task.setScheduledAt(scheduledAt);
                task.setDueAt(dueAt);
                taskRepository.save(task);
            }
        }
        appendEvent(
                id,
                LogisticsRequestEventType.RESCHEDULED,
                "Schedule updated",
                actorUserId,
                Map.of("scheduledAt", scheduledAt.toString(), "dueAt", dueAt.toString())
        );
        return saved;
    }

    @Override
    @Transactional
    public void onLinkedTaskStarted(String documentType, UUID documentId) {
        if (!DOCUMENT_TYPE.equals(documentType) || documentId == null) {
            return;
        }
        requestRepository.findByIdAndDeletedAtIsNull(documentId).ifPresent(request -> {
            if (request.getStatus() == LogisticsRequestStatus.APPROVED) {
                request.setStatus(LogisticsRequestStatus.IN_PROGRESS);
                requestRepository.save(request);
                appendEvent(documentId, LogisticsRequestEventType.IN_PROGRESS, "Execution started", null, Map.of());
            }
        });
    }

    @Override
    @Transactional
    public void onLinkedTaskCompleted(String documentType, UUID documentId) {
        if (!DOCUMENT_TYPE.equals(documentType) || documentId == null) {
            return;
        }
        requestRepository.findByIdAndDeletedAtIsNull(documentId).ifPresent(request -> {
            if (request.getStatus() != LogisticsRequestStatus.APPROVED
                    && request.getStatus() != LogisticsRequestStatus.IN_PROGRESS) {
                return;
            }
            List<WarehouseTask> tasks = taskRepository
                    .findByDocumentTypeAndDocumentIdAndDeletedAtIsNullOrderByCreatedAtAsc(
                            DOCUMENT_TYPE, documentId);
            boolean allTerminal = !tasks.isEmpty() && tasks.stream().allMatch(t ->
                    t.getStatus() == WarehouseTaskStatus.DONE
                            || t.getStatus() == WarehouseTaskStatus.CANCELLED);
            boolean anyDone = tasks.stream().anyMatch(t -> t.getStatus() == WarehouseTaskStatus.DONE);
            if (allTerminal && anyDone) {
                request.setStatus(LogisticsRequestStatus.AWAITING_VALIDATION);
                requestRepository.save(request);
                appendEvent(
                        documentId,
                        LogisticsRequestEventType.AWAITING_VALIDATION,
                        "All tasks finished — awaiting execution validation",
                        null,
                        Map.of()
                );
            } else if (request.getStatus() == LogisticsRequestStatus.APPROVED) {
                request.setStatus(LogisticsRequestStatus.IN_PROGRESS);
                requestRepository.save(request);
                appendEvent(documentId, LogisticsRequestEventType.IN_PROGRESS, "Execution started", null, Map.of());
            }
        });
    }

    private void spawnTasksAndAssign(LogisticsRequest request, UUID actorUserId) {
        if (request.getTasksSpawnedAt() != null) {
            return;
        }
        List<LogisticsRequestLine> lines = lineRepository.findByRequestIdOrderByLineNoAsc(request.getId());
        if (lines.isEmpty()) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot spawn tasks without product lines — add lines before approve");
        }
        List<WarehouseTask> spawned = new ArrayList<>();
        UUID lastAssignee = null;
        boolean interWarehouse = request.getRequestType() == LogisticsRequestType.WAREHOUSE_TO_WAREHOUSE;

        for (LogisticsRequestLine line : lines) {
            String title = request.getTitle() + " · L" + line.getLineNo();
            WarehouseTask originTask = spawnTask(
                    request,
                    line,
                    mapTaskType(request.getRequestType()),
                    interWarehouse ? title + " · ship" : title,
                    actorUserId,
                    false
            );
            line.setSpawnedTaskId(originTask.getId());
            lineRepository.save(line);

            UUID crewEmployeeId = resolveCrewEmployee(request);
            if (crewEmployeeId == null) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "Request has no assignee and team has no members — assign crew before approve");
            }
            assignSpawnedTask(originTask.getId(), crewEmployeeId, request, actorUserId);
            lastAssignee = crewEmployeeId;
            spawned.add(originTask);

            if (interWarehouse) {
                WarehouseTask receiveTask = spawnTask(
                        request,
                        line,
                        WarehouseTaskType.TRANSFER_IN,
                        title + " · receive",
                        actorUserId,
                        true
                );
                UUID receiveAssignee = request.getTeamId() != null
                        ? teamService.pickNextAssignee(request.getTeamId())
                        : crewEmployeeId;
                if (receiveAssignee == null) {
                    receiveAssignee = crewEmployeeId;
                }
                assignSpawnedTask(receiveTask.getId(), receiveAssignee, request, actorUserId);
                lastAssignee = receiveAssignee;
                spawned.add(receiveTask);
            }
        }

        if (lastAssignee != null) {
            request.setAssigneeEmployeeId(lastAssignee);
        }
        request.setTasksSpawnedAt(Instant.now());
        appendEvent(
                request.getId(),
                LogisticsRequestEventType.TASKS_SPAWNED,
                "Spawned " + spawned.size() + " warehouse task(s) assigned to crew",
                actorUserId,
                Map.of(
                        "taskCount", spawned.size(),
                        "assigneeEmployeeId", String.valueOf(lastAssignee),
                        "teamId", String.valueOf(request.getTeamId())
                )
        );
    }

    private UUID resolveCrewEmployee(LogisticsRequest request) {
        if (request.getAssigneeEmployeeId() != null) {
            requireEmployeeActive(request.getAssigneeEmployeeId());
            return request.getAssigneeEmployeeId();
        }
        if (request.getTeamId() != null) {
            return teamService.pickNextAssignee(request.getTeamId());
        }
        return null;
    }

    private void requireExecutableCargo(LogisticsRequest request) {
        List<LogisticsRequestLine> lines = lineRepository.findByRequestIdOrderByLineNoAsc(request.getId());
        if (lines.isEmpty()) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Add at least one product line (product + qty) before validate/approve");
        }
        for (LogisticsRequestLine line : lines) {
            if (line.getProductId() == null || line.getQty() == null
                    || line.getQty().compareTo(BigDecimal.ZERO) <= 0) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Each line needs a product and qty > 0");
            }
            UUID fromLoc = line.getFromLocationId() != null
                    ? line.getFromLocationId()
                    : request.getFromLocationId();
            UUID toLoc = line.getToLocationId() != null
                    ? line.getToLocationId()
                    : request.getToLocationId();
            if (fromLoc == null || toLoc == null) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "From/to locations are required on the request or each line for stock movement");
            }
            if (fromLoc.equals(toLoc)) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "From and to locations must differ — pick a different destination bin");
            }
            requireStockableLocation(fromLoc, "From");
            requireStockableLocation(toLoc, "To");
            requireAvailableStock(request, line, fromLoc);
        }
    }

    private void requireAvailableStock(LogisticsRequest request, LogisticsRequestLine line, UUID fromLoc) {
        UUID fromWh = request.getFromWarehouseId() != null
                ? request.getFromWarehouseId()
                : request.getWarehouseId();
        BigDecimal available = balanceRepository
                .search(fromWh, fromLoc, line.getProductId(), null)
                .stream()
                .map(StockBalance::available)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (available.compareTo(line.getQty()) < 0) {
            String sku = productRepository.findByIdAndDeletedAtIsNull(line.getProductId())
                    .map(Product::getSku)
                    .orElse(line.getProductId().toString());
            String locCode;
            try {
                StorageLocation loc = structureService.getLocation(fromLoc);
                locCode = loc.getCode() == null || loc.getCode().isBlank()
                        ? fromLoc.toString()
                        : loc.getCode();
            } catch (RuntimeException ignored) {
                locCode = fromLoc.toString();
            }
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Insufficient stock for " + sku + " at " + locCode
                            + " (need " + line.getQty().toPlainString()
                            + ", available " + available.toPlainString()
                            + ") — receive/putaway stock before validate/approve");
        }
    }

    private void requireDistinctLocations(UUID fromLocationId, UUID toLocationId) {
        if (fromLocationId != null && toLocationId != null && fromLocationId.equals(toLocationId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "From and to locations must differ — pick a different destination bin");
        }
    }

    private void requireStockableLocation(UUID locationId, String label) {
        StorageLocation location = structureService.getLocation(locationId);
        LocationStatus status = location.getStatus();
        if (status == LocationStatus.INACTIVE || status == LocationStatus.BLOCKED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    label + " location " + location.getCode() + " is " + status
                            + " — choose an ACTIVE bin before validate/approve");
        }
    }

    private void requireCrew(LogisticsRequest request) {
        if (request.getAssigneeEmployeeId() == null && request.getTeamId() == null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Assign a logistics team and/or employee before validate/approve");
        }
        if (request.getAssigneeEmployeeId() != null) {
            requireEmployeeActive(request.getAssigneeEmployeeId());
        }
        if (request.getTeamId() != null) {
            LogisticsTeam team = teamService.get(request.getTeamId());
            if (!team.isActive()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Team is inactive");
            }
            if (request.getAssigneeEmployeeId() == null
                    && memberRepository.findByTeamIdOrderByCreatedAtAsc(request.getTeamId()).isEmpty()) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Team has no members — add members or pick an employee");
            }
        }
    }

    private void assignSpawnedTask(
            UUID taskId,
            UUID crewEmployeeId,
            LogisticsRequest request,
            UUID actorUserId
    ) {
        taskService.assign(
                taskId,
                crewEmployeeId,
                request.getTeamId(),
                "Assigned from logistics request " + request.getNumber(),
                actorUserId
        );
    }

    private WarehouseTask spawnTask(
            LogisticsRequest request,
            LogisticsRequestLine line,
            WarehouseTaskType taskType,
            String title,
            UUID actorUserId,
            boolean destinationSide
    ) {
        UUID fromLoc = line.getFromLocationId() != null
                ? line.getFromLocationId()
                : request.getFromLocationId();
        UUID toLoc = line.getToLocationId() != null
                ? line.getToLocationId()
                : request.getToLocationId();
        UUID productId = line.getProductId();
        BigDecimal qty = line.getQty();
        UUID lineId = line.getId();
        String productLabel = productRepository.findByIdAndDeletedAtIsNull(productId)
                .map(p -> p.getSku() + " — " + p.getName())
                .orElse(productId.toString());
        String description = "Logistics " + request.getNumber()
                + " · line " + line.getLineNo()
                + " · " + productLabel
                + " · qty " + qty.toPlainString()
                + (destinationSide
                        ? " · receive/putaway at destination"
                        : " · move/transfer stock on complete");

        UUID executionWarehouseId = request.getWarehouseId();
        UUID toWarehouseForLoc = null;
        if (request.getRequestType() == LogisticsRequestType.WAREHOUSE_TRANSFER) {
            executionWarehouseId = request.getFromWarehouseId() != null
                    ? request.getFromWarehouseId()
                    : request.getWarehouseId();
            toWarehouseForLoc = request.getToWarehouseId();
        } else if (request.getRequestType() == LogisticsRequestType.WAREHOUSE_TO_WAREHOUSE) {
            if (destinationSide) {
                // Receive task on destination WH (stock already posted by origin TRANSFER_PREP).
                executionWarehouseId = request.getToWarehouseId();
                toWarehouseForLoc = null;
                fromLoc = null;
            } else {
                // Ship/transfer task posts stock from origin → destination locations.
                executionWarehouseId = request.getFromWarehouseId();
                toWarehouseForLoc = request.getToWarehouseId();
            }
        }

        return taskService.create(
                executionWarehouseId,
                taskType,
                request.getPriority(),
                title,
                description,
                request.getNotes(),
                request.getDueAt(),
                request.getScheduledAt(),
                fromLoc,
                toLoc,
                null,
                DOCUMENT_TYPE,
                request.getId(),
                request.getNumber(),
                productId,
                qty,
                lineId,
                actorUserId,
                toWarehouseForLoc,
                request.getTeamId()
        );
    }

    private void syncTaskAssignees(UUID requestId, UUID employeeId, UUID actorUserId) {
        LogisticsRequest request = get(requestId);
        for (WarehouseTask task : listLinkedTasks(requestId)) {
            if (task.getStatus() == WarehouseTaskStatus.OPEN) {
                taskService.assign(
                        task.getId(),
                        employeeId,
                        request.getTeamId(),
                        "Logistics request assign",
                        actorUserId
                );
            } else if (task.getStatus() == WarehouseTaskStatus.ASSIGNED
                    || task.getStatus() == WarehouseTaskStatus.IN_PROGRESS) {
                if (!employeeId.equals(task.getAssigneeEmployeeId())) {
                    taskService.reassign(
                            task.getId(),
                            employeeId,
                            request.getTeamId(),
                            "Logistics request assign",
                            actorUserId
                    );
                } else if (request.getTeamId() != null && !request.getTeamId().equals(task.getTeamId())) {
                    task.setTeamId(request.getTeamId());
                    taskRepository.save(task);
                }
            }
        }
    }

    private void notifyDelay(LogisticsRequest request) {
        List<String> recipients = new ArrayList<>();
        if (request.getAssigneeEmployeeId() != null) {
            employeeRepository.findByIdAndDeletedAtIsNull(request.getAssigneeEmployeeId()).ifPresent(emp -> {
                if (emp.getEmail() != null && !emp.getEmail().isBlank()) {
                    recipients.add(emp.getEmail().trim());
                }
            });
        }
        if (recipients.isEmpty() && request.getTeamId() != null) {
            for (LogisticsTeamMember member : memberRepository.findByTeamIdOrderByCreatedAtAsc(request.getTeamId())) {
                employeeRepository.findByIdAndDeletedAtIsNull(member.getEmployeeId()).ifPresent(emp -> {
                    if (emp.getEmail() != null && !emp.getEmail().isBlank()) {
                        recipients.add(emp.getEmail().trim());
                    }
                });
                if (!recipients.isEmpty()) {
                    break;
                }
            }
        }
        for (String email : recipients) {
            emailOutboxService.enqueue(
                    email,
                    EmailTemplateCode.LOGISTICS_DELAYED,
                    "Delayed logistics operation " + request.getNumber(),
                    Map.of(
                            "requestNumber", request.getNumber(),
                            "title", request.getTitle(),
                            "dueAt", request.getDueAt() != null ? request.getDueAt().toString() : "",
                            "firstName", "team"
                    )
            );
        }
    }

    private void appendEvent(
            UUID requestId,
            String eventType,
            String message,
            UUID actorUserId,
            Map<String, Object> metadata
    ) {
        LogisticsRequestEvent event = new LogisticsRequestEvent();
        event.setRequestId(requestId);
        event.setEventType(eventType);
        event.setMessage(message);
        event.setActorUserId(actorUserId);
        event.setMetadata(metadata == null ? new LinkedHashMap<>() : new LinkedHashMap<>(metadata));
        eventRepository.save(event);
    }

    private void audit(String eventType, UUID actorUserId, LogisticsRequest request) {
        auditService.record(
                eventType,
                AuditModules.LOGISTICS,
                AuditOutcome.SUCCESS,
                actorUserId,
                null,
                Map.of(
                        "requestId", request.getId().toString(),
                        "number", request.getNumber(),
                        "status", request.getStatus().name()
                )
        );
    }

    private static WarehouseTaskType mapTaskType(LogisticsRequestType type) {
        return switch (type) {
            case INTERNAL_MOVE -> WarehouseTaskType.RELOCATE;
            case WAREHOUSE_TRANSFER, WAREHOUSE_TO_WAREHOUSE -> WarehouseTaskType.TRANSFER_PREP;
            case DEPT_TO_WAREHOUSE -> WarehouseTaskType.PUTAWAY;
        };
    }

    private void validateTypeFields(
            LogisticsRequestType type,
            UUID warehouseId,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            UUID departmentId
    ) {
        switch (type) {
            case INTERNAL_MOVE -> {
                // single warehouse relocate
            }
            case WAREHOUSE_TRANSFER -> {
                // Corridor transfer: destination required; origin defaults to operating warehouse.
                // Spawns a single TRANSFER_PREP task on the origin warehouse.
                if (toWarehouseId == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED,
                            "Destination warehouse is required for warehouse transfer");
                }
                Warehouse to = warehouseService.requireActive(toWarehouseId);
                Warehouse from = warehouseService.requireActive(
                        fromWarehouseId != null ? fromWarehouseId : warehouseId);
                if (to.getId().equals(from.getId())) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "from and to warehouses must differ");
                }
            }
            case WAREHOUSE_TO_WAREHOUSE -> {
                // Full inter-warehouse: both sites required. Spawns TRANSFER_PREP (origin)
                // plus TRANSFER_IN (destination receive) per line.
                if (fromWarehouseId == null || toWarehouseId == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED,
                            "fromWarehouseId and toWarehouseId are both required for warehouse-to-warehouse");
                }
                Warehouse from = warehouseService.requireActive(fromWarehouseId);
                Warehouse to = warehouseService.requireActive(toWarehouseId);
                if (from.getId().equals(to.getId())) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "from and to warehouses must differ");
                }
            }
            case DEPT_TO_WAREHOUSE -> {
                if (departmentId == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "departmentId is required for department requests");
                }
                Department department = departmentService.get(departmentId);
                if (!department.getWarehouseId().equals(warehouseId)) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED,
                            "Department must belong to the request warehouse");
                }
            }
        }
    }

    private void requireEmployeeActive(UUID employeeId) {
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee must be active");
        }
    }

    private long countStatus(UUID warehouseId, LogisticsRequestStatus status) {
        if (warehouseId == null) {
            return requestRepository.countByStatusAndDeletedAtIsNull(status);
        }
        return requestRepository.countByWarehouseIdAndStatusAndDeletedAtIsNull(warehouseId, status);
    }

    private String nextRequestNumber() {
        long next = requestRepository.findMaxNumberSequence() + 1;
        return "LOR-" + String.format(Locale.ROOT, "%05d", next);
    }

    private String nextIncidentNumber() {
        long next = incidentRepository.findMaxNumberSequence() + 1;
        return "LIN-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static void requireStatus(LogisticsRequest request, LogisticsRequestStatus expected) {
        if (request.getStatus() != expected) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Only " + expected + " requests allowed");
        }
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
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

    public record TeamLoad(
            UUID teamId,
            long openCount,
            double estimatedHours,
            double capacityHours,
            double utilizationPercent
    ) {
    }

    public record EmployeeLoad(
            UUID employeeId,
            long openCount,
            double estimatedHours,
            double capacityHours,
            double utilizationPercent
    ) {
    }

    public record LogisticsDashboard(
            UUID warehouseId,
            long draftCount,
            long validatedCount,
            long approvedCount,
            long inProgressCount,
            long awaitingValidationCount,
            long completedCount,
            long cancelledCount,
            long delayedCount,
            long openIncidentCount,
            List<TeamLoad> teamLoads,
            List<EmployeeLoad> employeeLoads
    ) {
    }

    public record TaskProgress(long tasksTotal, long tasksDone, long tasksCancelled, int progressPercent) {
    }

    private double estimateWorkloadHours(LogisticsRequest request) {
        int lines = lineRepository.findByRequestIdOrderByLineNoAsc(request.getId()).size();
        double base = Math.max(1, lines) * HOURS_PER_LINE;
        if (request.getRequestType() == LogisticsRequestType.WAREHOUSE_TO_WAREHOUSE) {
            base *= 1.5;
        }
        double factor = switch (request.getPriority()) {
            case LOW -> 0.75;
            case NORMAL -> 1.0;
            case HIGH -> 1.5;
            case URGENT -> 2.0;
        };
        return base * factor;
    }

    private static double roundHours(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private static double utilizationPercent(double estimated, double capacity) {
        if (capacity <= 0) {
            return 0;
        }
        return BigDecimal.valueOf(estimated * 100.0 / capacity)
                .setScale(1, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private static final class MutableLoad {
        private long openCount;
        private double estimatedHours;

        void add(double hours) {
            openCount++;
            estimatedHours += hours;
        }
    }
}
