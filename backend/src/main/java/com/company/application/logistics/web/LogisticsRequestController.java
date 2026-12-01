package com.company.application.logistics.web;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;
import com.company.application.logistics.LogisticsHistoryRow;
import com.company.application.logistics.LogisticsIncident;
import com.company.application.logistics.LogisticsIncidentSeverity;
import com.company.application.logistics.LogisticsIncidentStatus;
import com.company.application.logistics.LogisticsRequest;
import com.company.application.logistics.LogisticsRequestService;
import com.company.application.logistics.LogisticsRequestService.LogisticsDashboard;
import com.company.application.logistics.LogisticsRequestStatus;
import com.company.application.logistics.LogisticsRequestType;
import com.company.application.logistics.web.LogisticsDtos.AssignRequest;
import com.company.application.logistics.web.LogisticsDtos.CancelRequest;
import com.company.application.logistics.web.LogisticsDtos.CreateRequestBody;
import com.company.application.logistics.web.LogisticsDtos.DashboardResponse;
import com.company.application.logistics.web.LogisticsDtos.EmployeeLoadResponse;
import com.company.application.logistics.web.LogisticsDtos.HistoryEventResponse;
import com.company.application.logistics.web.LogisticsDtos.IncidentAssignRequest;
import com.company.application.logistics.web.LogisticsDtos.IncidentCreateRequest;
import com.company.application.logistics.web.LogisticsDtos.IncidentEscalateRequest;
import com.company.application.logistics.web.LogisticsDtos.IncidentResolveRequest;
import com.company.application.logistics.web.LogisticsDtos.IncidentResponse;
import com.company.application.logistics.web.LogisticsDtos.LineRequest;
import com.company.application.logistics.web.LogisticsDtos.LineResponse;
import com.company.application.logistics.web.LogisticsDtos.RequestResponse;
import com.company.application.logistics.web.LogisticsDtos.RescheduleRequest;
import com.company.application.logistics.web.LogisticsDtos.TeamLoadResponse;
import com.company.application.logistics.web.LogisticsDtos.TimelineEventResponse;
import com.company.application.logistics.web.LogisticsDtos.UpdateRequestBody;
import com.company.application.task.WarehouseTask;
import com.company.application.task.WarehouseTaskPriority;

@RestController
@RequestMapping("/api/v1/logistics")
public class LogisticsRequestController {

    private final LogisticsRequestService requestService;

    public LogisticsRequestController(LogisticsRequestService requestService) {
        this.requestService = requestService;
    }

    @GetMapping("/requests")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public List<RequestResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) LogisticsRequestStatus status,
            @RequestParam(required = false) LogisticsRequestType requestType,
            @RequestParam(required = false) WarehouseTaskPriority priority,
            @RequestParam(required = false) UUID teamId
    ) {
        return requestService.search(q, warehouseId, status, requestType, priority, teamId).stream()
                .map(RequestResponse::summary)
                .toList();
    }

    @GetMapping("/requests/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public RequestResponse get(@PathVariable UUID id) {
        return toDetail(id);
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_CREATE + "')")
    public RequestResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateRequestBody body
    ) {
        LogisticsRequest created = requestService.create(
                body.requestType(),
                body.priority(),
                body.title(),
                body.notes(),
                body.warehouseId(),
                body.fromWarehouseId(),
                body.toWarehouseId(),
                body.departmentId(),
                body.fromLocationId(),
                body.toLocationId(),
                body.scheduledAt(),
                body.dueAt(),
                principal == null ? null : principal.getUser().getId()
        );
        return toDetail(created.getId());
    }

    @PutMapping("/requests/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_CREATE + "')")
    public RequestResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateRequestBody body) {
        requestService.updateDraft(
                id,
                body.priority(),
                body.title(),
                body.notes(),
                body.fromWarehouseId(),
                body.toWarehouseId(),
                body.departmentId(),
                body.fromLocationId(),
                body.toLocationId(),
                body.scheduledAt(),
                body.dueAt()
        );
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/reschedule")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_CREATE + "') or hasAuthority('" + Permissions.LOGISTICS_ASSIGN + "')")
    public RequestResponse reschedule(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody RescheduleRequest body
    ) {
        requestService.reschedule(
                id,
                body.scheduledAt(),
                body.dueAt(),
                principal == null ? null : principal.getUser().getId()
        );
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/lines")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_CREATE + "')")
    public LineResponse addLine(@PathVariable UUID id, @Valid @RequestBody LineRequest body) {
        return LineResponse.from(requestService.addLine(
                id,
                body.productId(),
                body.qty(),
                body.lotHint(),
                body.serialHint(),
                body.fromLocationId(),
                body.toLocationId(),
                body.notes()
        ));
    }

    @DeleteMapping("/requests/{id}/lines/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_CREATE + "')")
    public void removeLine(@PathVariable UUID id, @PathVariable UUID lineId) {
        requestService.removeLine(id, lineId);
    }

    @PostMapping("/requests/{id}/validate")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_VALIDATE + "')")
    public RequestResponse validate(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        requestService.validate(id, principal == null ? null : principal.getUser().getId());
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/approve")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_APPROVE + "')")
    public RequestResponse approve(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        requestService.approve(id, principal == null ? null : principal.getUser().getId());
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/assign")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_ASSIGN + "')")
    public RequestResponse assign(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AssignRequest body
    ) {
        requestService.assign(
                id,
                body.employeeId(),
                body.teamId(),
                principal == null ? null : principal.getUser().getId()
        );
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/complete")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_APPROVE + "') or hasAuthority('" + Permissions.LOGISTICS_VALIDATE + "')")
    public RequestResponse complete(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        requestService.confirmExecution(id, principal == null ? null : principal.getUser().getId());
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/confirm-execution")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_VALIDATE + "')")
    public RequestResponse confirmExecution(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        requestService.confirmExecution(id, principal == null ? null : principal.getUser().getId());
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_CANCEL + "')")
    public RequestResponse cancel(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) CancelRequest body
    ) {
        requestService.cancel(
                id,
                body == null ? null : body.reason(),
                principal == null ? null : principal.getUser().getId()
        );
        return toDetail(id);
    }

    @PostMapping("/requests/{id}/incidents")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_INCIDENT + "')")
    public IncidentResponse reportIncident(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody IncidentCreateRequest body
    ) {
        LogisticsIncident incident = requestService.reportIncident(
                id,
                body.severity(),
                body.title(),
                body.description(),
                body.assigneeEmployeeId(),
                principal == null ? null : principal.getUser().getId()
        );
        return toIncidentResponse(incident);
    }

    @PostMapping("/requests/{id}/incidents/{incidentId}/resolve")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_INCIDENT + "')")
    public IncidentResponse resolveIncident(
            @PathVariable UUID id,
            @PathVariable UUID incidentId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) IncidentResolveRequest body
    ) {
        return toIncidentResponse(requestService.resolveIncident(
                id,
                incidentId,
                body == null ? null : body.resolutionNotes(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @GetMapping("/incidents")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_INCIDENT + "') or hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public List<IncidentResponse> listIncidents(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) LogisticsIncidentStatus status,
            @RequestParam(required = false) LogisticsIncidentSeverity severity
    ) {
        return requestService.searchIncidents(q, warehouseId, status, severity).stream()
                .map(this::toIncidentResponse)
                .toList();
    }

    @PostMapping("/incidents/{incidentId}/assign")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_INCIDENT + "')")
    public IncidentResponse assignIncident(
            @PathVariable UUID incidentId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody IncidentAssignRequest body
    ) {
        return toIncidentResponse(requestService.assignIncident(
                incidentId,
                body.employeeId(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PostMapping("/incidents/{incidentId}/escalate")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_INCIDENT + "')")
    public IncidentResponse escalateIncident(
            @PathVariable UUID incidentId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) IncidentEscalateRequest body
    ) {
        return toIncidentResponse(requestService.escalateIncident(
                incidentId,
                body == null ? null : body.reason(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PostMapping("/incidents/{incidentId}/resolve")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_INCIDENT + "')")
    public IncidentResponse resolveIncidentGlobal(
            @PathVariable UUID incidentId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) IncidentResolveRequest body
    ) {
        return toIncidentResponse(requestService.resolveIncidentById(
                incidentId,
                body == null ? null : body.resolutionNotes(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @GetMapping("/requests/{id}/timeline")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public List<TimelineEventResponse> timeline(@PathVariable UUID id) {
        return requestService.timeline(id).stream().map(TimelineEventResponse::from).toList();
    }

    @GetMapping("/plan")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public List<RequestResponse> plan(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        return requestService.plan(warehouseId, from, to).stream()
                .map(RequestResponse::summary)
                .toList();
    }

    @GetMapping("/alerts/delayed")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DASHBOARD + "')")
    @Transactional(readOnly = true)
    public List<RequestResponse> delayed(@RequestParam(required = false) UUID warehouseId) {
        return requestService.listDelayed(warehouseId).stream()
                .map(RequestResponse::summary)
                .toList();
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DASHBOARD + "')")
    @Transactional(readOnly = true)
    public DashboardResponse dashboard(@RequestParam(required = false) UUID warehouseId) {
        LogisticsDashboard d = requestService.dashboard(warehouseId);
        return new DashboardResponse(
                d.warehouseId(),
                d.draftCount(),
                d.validatedCount(),
                d.approvedCount(),
                d.inProgressCount(),
                d.awaitingValidationCount(),
                d.completedCount(),
                d.cancelledCount(),
                d.delayedCount(),
                d.openIncidentCount(),
                d.teamLoads().stream()
                        .map(t -> new TeamLoadResponse(
                                t.teamId(),
                                t.openCount(),
                                t.estimatedHours(),
                                t.capacityHours(),
                                t.utilizationPercent()))
                        .toList(),
                d.employeeLoads().stream()
                        .map(e -> new EmployeeLoadResponse(
                                e.employeeId(),
                                e.openCount(),
                                e.estimatedHours(),
                                e.capacityHours(),
                                e.utilizationPercent()))
                        .toList()
        );
    }

    @GetMapping("/history")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public List<HistoryEventResponse> history(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "100") int limit
    ) {
        return requestService.searchHistory(warehouseId, from, to, eventType, q, limit).stream()
                .map(HistoryEventResponse::from)
                .toList();
    }

    @GetMapping("/history/export")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> historyExport(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String q
    ) {
        List<LogisticsHistoryRow> rows =
                requestService.searchHistory(warehouseId, from, to, eventType, q, 500);
        StringBuilder csv = new StringBuilder();
        csv.append("createdAt,eventType,requestNumber,requestTitle,requestStatus,warehouseId,message,actorUserId\n");
        for (LogisticsHistoryRow row : rows) {
            csv.append(csvEsc(row.createdAt() == null ? "" : row.createdAt().toString())).append(',')
                    .append(csvEsc(row.eventType())).append(',')
                    .append(csvEsc(row.requestNumber())).append(',')
                    .append(csvEsc(row.requestTitle())).append(',')
                    .append(csvEsc(row.requestStatus() == null ? "" : row.requestStatus().name())).append(',')
                    .append(csvEsc(row.warehouseId() == null ? "" : row.warehouseId().toString())).append(',')
                    .append(csvEsc(row.message())).append(',')
                    .append(csvEsc(row.actorUserId() == null ? "" : row.actorUserId().toString()))
                    .append('\n');
        }
        byte[] body = csv.toString().getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"logistics-history.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(body);
    }

    private static String csvEsc(String value) {
        if (value == null) {
            return "";
        }
        String v = value.replace("\"", "\"\"");
        if (v.contains(",") || v.contains("\"") || v.contains("\n") || v.contains("\r")) {
            return "\"" + v + "\"";
        }
        return v;
    }

    private RequestResponse toDetail(UUID id) {
        LogisticsRequest request = requestService.get(id);
        List<WarehouseTask> tasks = requestService.listLinkedTasks(id);
        return RequestResponse.from(
                request,
                requestService.listLines(id),
                tasks,
                requestService.listIncidents(id)
        );
    }

    private IncidentResponse toIncidentResponse(LogisticsIncident incident) {
        String requestNumber = null;
        try {
            requestNumber = requestService.get(incident.getRequestId()).getNumber();
        } catch (RuntimeException ignored) {
            // leave null when request is unavailable
        }
        return IncidentResponse.from(incident, requestNumber);
    }
}
