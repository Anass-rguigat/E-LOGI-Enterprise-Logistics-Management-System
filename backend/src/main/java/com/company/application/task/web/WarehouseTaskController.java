package com.company.application.task.web;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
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
import com.company.application.task.WarehouseTask;
import com.company.application.task.WarehouseTaskDashboardService;
import com.company.application.task.WarehouseTaskPriority;
import com.company.application.task.WarehouseTaskService;
import com.company.application.task.WarehouseTaskStatus;
import com.company.application.task.WarehouseTaskType;
import com.company.application.task.web.WarehouseTaskDtos.AssignRequest;
import com.company.application.task.web.WarehouseTaskDtos.AssignmentResponse;
import com.company.application.task.web.WarehouseTaskDtos.CancelRequest;
import com.company.application.task.web.WarehouseTaskDtos.CreateRequest;
import com.company.application.task.web.WarehouseTaskDtos.ProductivityResponse;
import com.company.application.task.web.WarehouseTaskDtos.TaskResponse;
import com.company.application.task.web.WarehouseTaskDtos.UpdateRequest;
import com.company.application.task.web.WarehouseTaskDtos.WorkloadResponse;

@RestController
@RequestMapping("/api/v1/warehouse-tasks")
public class WarehouseTaskController {

    private final WarehouseTaskService taskService;
    private final WarehouseTaskDashboardService dashboardService;

    public WarehouseTaskController(
            WarehouseTaskService taskService,
            WarehouseTaskDashboardService dashboardService
    ) {
        this.taskService = taskService;
        this.dashboardService = dashboardService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.TASK_READ + "')")
    @Transactional(readOnly = true)
    public List<TaskResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) WarehouseTaskStatus status,
            @RequestParam(required = false) WarehouseTaskPriority priority,
            @RequestParam(required = false) WarehouseTaskType taskType,
            @RequestParam(required = false) UUID assigneeEmployeeId,
            @RequestParam(required = false, defaultValue = "false") boolean overdueOnly
    ) {
        return taskService.search(
                        q, warehouseId, status, priority, taskType, assigneeEmployeeId, overdueOnly)
                .stream()
                .map(t -> TaskResponse.from(t, List.of()))
                .toList();
    }

    @GetMapping("/dashboard/workload")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_DASHBOARD + "')")
    @Transactional(readOnly = true)
    public WorkloadResponse workload(@RequestParam UUID warehouseId) {
        return WorkloadResponse.from(dashboardService.workload(warehouseId));
    }

    @GetMapping("/dashboard/productivity")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_DASHBOARD + "')")
    @Transactional(readOnly = true)
    public ProductivityResponse productivity(
            @RequestParam UUID warehouseId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to
    ) {
        return ProductivityResponse.from(dashboardService.productivity(warehouseId, from, to));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_READ + "')")
    @Transactional(readOnly = true)
    public TaskResponse get(@PathVariable UUID id) {
        return toDetail(taskService.get(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TASK_CREATE + "')")
    public TaskResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateRequest request
    ) {
        WarehouseTask created = taskService.create(
                request.warehouseId(),
                request.taskType(),
                request.priority(),
                request.title(),
                request.description(),
                request.notes(),
                request.dueAt(),
                request.fromLocationId(),
                request.toLocationId(),
                request.zoneId(),
                request.documentType(),
                request.documentId(),
                request.reference(),
                principal == null ? null : principal.getUser().getId()
        );
        return toDetail(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_CREATE + "')")
    public TaskResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateRequest request) {
        taskService.update(
                id,
                request.priority(),
                request.title(),
                request.description(),
                request.notes(),
                request.dueAt(),
                request.fromLocationId(),
                request.toLocationId(),
                request.zoneId(),
                request.documentType(),
                request.documentId(),
                request.reference()
        );
        return toDetail(taskService.get(id));
    }

    @PostMapping("/{id}/assign")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_ASSIGN + "')")
    public TaskResponse assign(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AssignRequest request
    ) {
        return toDetail(taskService.assign(
                id,
                request.employeeId(),
                request.reason(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/reassign")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_ASSIGN + "')")
    public TaskResponse reassign(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AssignRequest request
    ) {
        return toDetail(taskService.reassign(
                id,
                request.employeeId(),
                request.reason(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/start")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_EXECUTE + "')")
    public TaskResponse start(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return toDetail(taskService.start(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_EXECUTE + "')")
    public TaskResponse complete(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return toDetail(taskService.complete(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.TASK_CANCEL + "')")
    public TaskResponse cancel(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) CancelRequest request
    ) {
        String reason = request == null ? null : request.reason();
        return toDetail(taskService.cancel(
                id, reason, principal == null ? null : principal.getUser().getId()));
    }

    private TaskResponse toDetail(WarehouseTask task) {
        List<AssignmentResponse> assignments = taskService.listAssignments(task.getId()).stream()
                .map(AssignmentResponse::from)
                .toList();
        return TaskResponse.from(task, assignments);
    }
}
