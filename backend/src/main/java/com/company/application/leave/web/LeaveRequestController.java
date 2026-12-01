package com.company.application.leave.web;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;
import com.company.application.files.StoredFile;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.leave.LeaveRequest;
import com.company.application.leave.LeaveRequestService;
import com.company.application.leave.LeaveStatus;
import com.company.application.leave.LeaveType;

@RestController
@RequestMapping("/api/v1/leaves")
public class LeaveRequestController {

    private final LeaveRequestService leaveRequestService;
    private final EmployeeRepository employeeRepository;

    public LeaveRequestController(
            LeaveRequestService leaveRequestService,
            EmployeeRepository employeeRepository
    ) {
        this.leaveRequestService = leaveRequestService;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping
    @PreAuthorize(
            "hasAuthority('" + Permissions.LEAVE_READ + "') or hasAuthority('"
                    + Permissions.LEAVE_READ_OWN + "') or hasAuthority('"
                    + Permissions.LEAVE_APPROVE + "')"
    )
    @Transactional(readOnly = true)
    public Page<LeaveRequestResponse> list(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) LeaveStatus status,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) LeaveType leaveType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(required = false, defaultValue = "false") boolean ownOnly,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<LeaveRequest> page = leaveRequestService.search(
                principal.getUser().getId(),
                q,
                status,
                employeeId,
                leaveType,
                dateFrom,
                dateTo,
                ownOnly,
                pageable
        );
        Map<UUID, Employee> employees = loadEmployees(page.getContent());
        Map<UUID, StoredFile> files = loadFiles(page.getContent());
        return page.map(l -> toResponse(l, employees, files));
    }

    @GetMapping("/{id}")
    @PreAuthorize(
            "hasAuthority('" + Permissions.LEAVE_READ + "') or hasAuthority('"
                    + Permissions.LEAVE_READ_OWN + "') or hasAuthority('"
                    + Permissions.LEAVE_APPROVE + "') or hasAuthority('"
                    + Permissions.LEAVE_REQUEST + "')"
    )
    @Transactional(readOnly = true)
    public LeaveRequestResponse get(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        LeaveRequest leave = leaveRequestService.get(principal.getUser().getId(), id);
        return toResponse(leave, loadEmployees(java.util.List.of(leave)), loadFiles(java.util.List.of(leave)));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(
            "hasAuthority('" + Permissions.LEAVE_REQUEST + "') or hasAuthority('"
                    + Permissions.LEAVE_READ_OWN + "') or hasAuthority('"
                    + Permissions.LEAVE_APPROVE + "')"
    )
    public LeaveRequestResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam LeaveType leaveType,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam String reason,
            @RequestPart(value = "file", required = false) MultipartFile file
    ) {
        LeaveRequest leave = leaveRequestService.request(
                principal.getUser().getId(),
                employeeId,
                leaveType,
                startDate,
                endDate,
                reason,
                file
        );
        return toResponse(leave, loadEmployees(java.util.List.of(leave)), loadFiles(java.util.List.of(leave)));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAuthority('" + Permissions.LEAVE_APPROVE + "')")
    public LeaveRequestResponse approve(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewLeaveRequest body
    ) {
        LeaveRequest leave = leaveRequestService.approve(
                principal.getUser().getId(),
                id,
                body == null ? null : body.reviewerComment()
        );
        return toResponse(leave, loadEmployees(java.util.List.of(leave)), loadFiles(java.util.List.of(leave)));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAuthority('" + Permissions.LEAVE_APPROVE + "')")
    public LeaveRequestResponse reject(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody ReviewLeaveRequest body
    ) {
        LeaveRequest leave = leaveRequestService.reject(
                principal.getUser().getId(),
                id,
                body == null ? null : body.reviewerComment()
        );
        return toResponse(leave, loadEmployees(java.util.List.of(leave)), loadFiles(java.util.List.of(leave)));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize(
            "hasAuthority('" + Permissions.LEAVE_REQUEST + "') or hasAuthority('"
                    + Permissions.LEAVE_READ_OWN + "') or hasAuthority('"
                    + Permissions.LEAVE_APPROVE + "')"
    )
    public LeaveRequestResponse cancel(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        LeaveRequest leave = leaveRequestService.cancel(principal.getUser().getId(), id);
        return toResponse(leave, loadEmployees(java.util.List.of(leave)), loadFiles(java.util.List.of(leave)));
    }

    private LeaveRequestResponse toResponse(
            LeaveRequest leave,
            Map<UUID, Employee> employees,
            Map<UUID, StoredFile> files
    ) {
        return LeaveRequestResponse.from(
                leave,
                employees.get(leave.getEmployeeId()),
                leave.getFileId() == null ? null : files.get(leave.getFileId())
        );
    }

    private Map<UUID, Employee> loadEmployees(java.util.List<LeaveRequest> leaves) {
        Set<UUID> ids = leaves.stream().map(LeaveRequest::getEmployeeId).collect(Collectors.toSet());
        Map<UUID, Employee> map = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Employee e : employeeRepository.findAllById(ids)) {
                map.put(e.getId(), e);
            }
        }
        return map;
    }

    private Map<UUID, StoredFile> loadFiles(java.util.List<LeaveRequest> leaves) {
        Map<UUID, StoredFile> map = new HashMap<>();
        for (LeaveRequest leave : leaves) {
            if (leave.getFileId() == null) {
                continue;
            }
            try {
                map.put(leave.getFileId(), leaveRequestService.getFileMeta(leave.getFileId()));
            } catch (RuntimeException ignored) {
                // File metadata is optional in the response.
            }
        }
        return map;
    }
}
