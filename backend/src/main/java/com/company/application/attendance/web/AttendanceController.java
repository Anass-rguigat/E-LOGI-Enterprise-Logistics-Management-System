package com.company.application.attendance.web;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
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

import com.company.application.attendance.AttendanceRecord;
import com.company.application.attendance.AttendanceResponseAssembler;
import com.company.application.attendance.AttendanceService;
import com.company.application.attendance.AttendanceStatus;
import com.company.application.attendance.CreateAttendanceCommand;
import com.company.application.attendance.UpdateAttendanceCommand;
import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;

/**
 * Attendance API: employee self check-in/out, manual CRUD for managers, and export.
 * Leave validation / corrections / period closure are out of scope for this module.
 */
@RestController
@RequestMapping("/api/v1/attendance")
public class AttendanceController {

    private final AttendanceService attendanceService;
    private final AttendanceResponseAssembler assembler;

    public AttendanceController(
            AttendanceService attendanceService,
            AttendanceResponseAssembler assembler
    ) {
        this.attendanceService = attendanceService;
        this.assembler = assembler;
    }

    @GetMapping("/me/today")
    @PreAuthorize(
            "hasAuthority('" + Permissions.ATTENDANCE_READ_OWN + "') or hasAuthority('"
                    + Permissions.ATTENDANCE_CHECK_IN + "')"
    )
    @Transactional(readOnly = true)
    public AttendanceRecordResponse today(@AuthenticationPrincipal AuthenticatedUser principal) {
        AttendanceRecord record = attendanceService.getToday(principal.getUser().getId());
        return record == null ? null : assembler.toResponse(record);
    }

    @GetMapping("/me/history")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_READ_OWN + "')")
    @Transactional(readOnly = true)
    public Page<AttendanceRecordResponse> history(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo,
            @PageableDefault(size = 30, sort = "attendanceDate", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return attendanceService.history(principal.getUser().getId(), dateFrom, dateTo, pageable)
                .map(assembler::toResponse);
    }

    @PostMapping("/me/check-in")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_CHECK_IN + "')")
    public AttendanceRecordResponse checkIn(@AuthenticationPrincipal AuthenticatedUser principal) {
        return assembler.toResponse(attendanceService.checkIn(principal.getUser().getId()));
    }

    @PostMapping("/me/check-out")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_CHECK_OUT + "')")
    public AttendanceRecordResponse checkOut(@AuthenticationPrincipal AuthenticatedUser principal) {
        return assembler.toResponse(attendanceService.checkOut(principal.getUser().getId()));
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_READ + "')")
    @Transactional(readOnly = true)
    public AttendanceDashboardResponse dashboard(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) LocalDate date
    ) {
        return attendanceService.dashboard(principal.getUser().getId(), date);
    }

    @GetMapping("/export")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_EXPORT + "')")
    @Transactional(readOnly = true)
    public ResponseEntity<String> export(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID shiftId,
            @RequestParam(required = false) AttendanceStatus attendanceStatus,
            @RequestParam(required = false) String q
    ) {
        List<AttendanceRecord> records = attendanceService.listForExport(
                principal.getUser().getId(),
                dateFrom,
                dateTo,
                employeeId,
                warehouseId,
                departmentId,
                shiftId,
                attendanceStatus,
                null,
                q
        );
        Map<UUID, AttendanceRecordResponse> mapped = assembler.toResponseMap(records);
        StringBuilder csv = new StringBuilder();
        csv.append("id,employeeNumber,employeeName,warehouseCode,departmentCode,shiftCode,attendanceDate,")
                .append("checkInAt,checkOutAt,workedMinutes,lateMinutes,earlyDepartureMinutes,overtimeMinutes,")
                .append("attendanceStatus,source\n");
        for (AttendanceRecord record : records) {
            AttendanceRecordResponse r = mapped.get(record.getId());
            csv.append(csv(r.id())).append(',')
                    .append(csv(r.employeeNumber())).append(',')
                    .append(csv(r.employeeName())).append(',')
                    .append(csv(r.warehouseCode())).append(',')
                    .append(csv(r.departmentCode())).append(',')
                    .append(csv(r.shiftCode())).append(',')
                    .append(csv(r.attendanceDate())).append(',')
                    .append(csv(r.checkInAt())).append(',')
                    .append(csv(r.checkOutAt())).append(',')
                    .append(r.workedMinutes()).append(',')
                    .append(r.lateMinutes()).append(',')
                    .append(r.earlyDepartureMinutes()).append(',')
                    .append(r.overtimeMinutes()).append(',')
                    .append(csv(r.attendanceStatus())).append(',')
                    .append(csv(r.source())).append('\n');
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"attendance-export.csv\"")
                .contentType(new MediaType("text", "csv"))
                .body(csv.toString());
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_READ + "')")
    @Transactional(readOnly = true)
    public Page<AttendanceRecordResponse> search(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID shiftId,
            @RequestParam(required = false) AttendanceStatus attendanceStatus,
            @RequestParam(required = false) String q,
            @PageableDefault(size = 50, sort = "attendanceDate", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<AttendanceRecord> page = attendanceService.search(
                principal.getUser().getId(),
                dateFrom,
                dateTo,
                employeeId,
                warehouseId,
                departmentId,
                shiftId,
                attendanceStatus,
                null,
                q,
                pageable
        );
        Map<UUID, AttendanceRecordResponse> mapped = assembler.toResponseMap(page.getContent());
        return page.map(r -> mapped.get(r.getId()));
    }

    @GetMapping("/{id:[0-9a-fA-F-]{36}}")
    @PreAuthorize(
            "hasAuthority('" + Permissions.ATTENDANCE_READ + "') or hasAuthority('"
                    + Permissions.ATTENDANCE_READ_OWN + "')"
    )
    @Transactional(readOnly = true)
    public AttendanceRecordResponse get(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        return assembler.toResponse(attendanceService.get(principal.getUser().getId(), id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_CREATE + "')")
    public AttendanceRecordResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateAttendanceRequest request
    ) {
        return assembler.toResponse(attendanceService.create(
                principal.getUser().getId(),
                new CreateAttendanceCommand(
                        request.employeeId(),
                        request.shiftId(),
                        request.attendanceDate(),
                        request.checkInAt(),
                        request.checkOutAt(),
                        request.notes(),
                        request.reason()
                )
        ));
    }

    @PutMapping("/{id:[0-9a-fA-F-]{36}}")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_UPDATE + "')")
    public AttendanceRecordResponse update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateAttendanceRequest request
    ) {
        return assembler.toResponse(attendanceService.update(
                principal.getUser().getId(),
                id,
                new UpdateAttendanceCommand(
                        request.shiftId(),
                        request.checkInAt(),
                        request.checkOutAt(),
                        request.notes(),
                        request.reason()
                )
        ));
    }

    @DeleteMapping("/{id:[0-9a-fA-F-]{36}}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_DELETE + "')")
    public void delete(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        attendanceService.softDelete(principal.getUser().getId(), id);
    }

    private static String csv(Object value) {
        if (value == null) {
            return "";
        }
        String raw = value.toString();
        if (raw.contains(",") || raw.contains("\"") || raw.contains("\n")) {
            return "\"" + raw.replace("\"", "\"\"") + "\"";
        }
        return raw;
    }
}
