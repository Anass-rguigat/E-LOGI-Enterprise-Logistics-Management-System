package com.company.application.attendance.web;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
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

import com.company.application.attendance.CreateWorkShiftCommand;
import com.company.application.attendance.UpdateWorkShiftCommand;
import com.company.application.attendance.WorkShift;
import com.company.application.attendance.WorkShiftService;
import com.company.application.authorization.Permissions;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentRepository;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionRepository;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;

@RestController
@RequestMapping("/api/v1/work-shifts")
public class WorkShiftController {

    private final WorkShiftService workShiftService;
    private final WarehouseRepository warehouseRepository;
    private final DepartmentRepository departmentRepository;
    private final PositionRepository positionRepository;

    public WorkShiftController(
            WorkShiftService workShiftService,
            WarehouseRepository warehouseRepository,
            DepartmentRepository departmentRepository,
            PositionRepository positionRepository
    ) {
        this.workShiftService = workShiftService;
        this.warehouseRepository = warehouseRepository;
        this.departmentRepository = departmentRepository;
        this.positionRepository = positionRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_MANAGE_SHIFTS + "')")
    @Transactional(readOnly = true)
    public Page<WorkShiftResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID positionId,
            @PageableDefault(size = 50, sort = "name", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        Page<WorkShift> page = workShiftService.search(
                q, active, warehouseId, departmentId, positionId, pageable);
        Map<UUID, String> codes = loadCodes(page.getContent());
        return page.map(s -> toResponse(s, codes));
    }

    @GetMapping("/active")
    @PreAuthorize(
            "hasAuthority('" + Permissions.ATTENDANCE_READ + "') or hasAuthority('"
                    + Permissions.ATTENDANCE_MANAGE_SHIFTS + "') or hasAuthority('"
                    + Permissions.ATTENDANCE_READ_OWN + "') or hasAuthority('"
                    + Permissions.ATTENDANCE_CREATE + "')"
    )
    @Transactional(readOnly = true)
    public List<WorkShiftResponse> listActive(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID positionId
    ) {
        List<WorkShift> shifts = workShiftService.listActive(warehouseId, departmentId, positionId);
        Map<UUID, String> codes = loadCodes(shifts);
        return shifts.stream().map(s -> toResponse(s, codes)).toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_MANAGE_SHIFTS + "')")
    @Transactional(readOnly = true)
    public WorkShiftResponse get(@PathVariable UUID id) {
        WorkShift shift = workShiftService.get(id);
        return toResponse(shift, loadCodes(List.of(shift)));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_MANAGE_SHIFTS + "')")
    public WorkShiftResponse create(@Valid @RequestBody WorkShiftRequest request) {
        WorkShift shift = workShiftService.create(new CreateWorkShiftCommand(
                request.warehouseId(),
                request.departmentId(),
                request.positionId(),
                request.code(),
                request.name(),
                request.startTime(),
                request.endTime(),
                request.breakMinutes(),
                request.graceLateMinutes(),
                request.graceEarlyMinutes(),
                request.crossesMidnight(),
                request.active(),
                request.notes()
        ));
        return toResponse(shift, loadCodes(List.of(shift)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_MANAGE_SHIFTS + "')")
    public WorkShiftResponse update(@PathVariable UUID id, @Valid @RequestBody WorkShiftRequest request) {
        WorkShift shift = workShiftService.update(id, new UpdateWorkShiftCommand(
                request.warehouseId(),
                request.departmentId(),
                request.positionId(),
                request.code(),
                request.name(),
                request.startTime(),
                request.endTime(),
                request.breakMinutes(),
                request.graceLateMinutes(),
                request.graceEarlyMinutes(),
                request.crossesMidnight(),
                request.active(),
                request.notes()
        ));
        return toResponse(shift, loadCodes(List.of(shift)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.ATTENDANCE_MANAGE_SHIFTS + "')")
    public void delete(@PathVariable UUID id) {
        workShiftService.softDelete(id);
    }

    private WorkShiftResponse toResponse(WorkShift shift, Map<UUID, String> codes) {
        return WorkShiftResponse.from(
                shift,
                codes.get(shift.getWarehouseId()),
                shift.getDepartmentId() == null ? null : codes.get(shift.getDepartmentId()),
                shift.getPositionId() == null ? null : codes.get(shift.getPositionId())
        );
    }

    private Map<UUID, String> loadCodes(List<WorkShift> shifts) {
        Set<UUID> warehouseIds = shifts.stream()
                .map(WorkShift::getWarehouseId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<UUID> departmentIds = shifts.stream()
                .map(WorkShift::getDepartmentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<UUID> positionIds = shifts.stream()
                .map(WorkShift::getPositionId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<UUID, String> codes = new HashMap<>();
        if (!warehouseIds.isEmpty()) {
            for (Warehouse w : warehouseRepository.findAllById(warehouseIds)) {
                codes.put(w.getId(), w.getCode());
            }
        }
        if (!departmentIds.isEmpty()) {
            for (Department d : departmentRepository.findAllById(departmentIds)) {
                codes.put(d.getId(), d.getCode());
            }
        }
        if (!positionIds.isEmpty()) {
            for (Position p : positionRepository.findAllById(positionIds)) {
                codes.put(p.getId(), p.getCode());
            }
        }
        return codes;
    }
}
