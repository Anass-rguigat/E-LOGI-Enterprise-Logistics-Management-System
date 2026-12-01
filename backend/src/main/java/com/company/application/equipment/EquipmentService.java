package com.company.application.equipment;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.equipment.web.EquipmentDtos.EquipmentReminderResponse;
import com.company.application.hr.EmployeeRepository;
import com.company.application.warehouse.WarehouseRepository;

@Service
public class EquipmentService {

    private final WarehouseEquipmentRepository equipmentRepository;
    private final WarehouseEquipmentAssignmentRepository assignmentRepository;
    private final WarehouseEquipmentInspectionRepository inspectionRepository;
    private final WarehouseEquipmentUsageLogRepository usageLogRepository;
    private final WarehouseEquipmentScheduleRepository scheduleRepository;
    private final WarehouseRepository warehouseRepository;
    private final EmployeeRepository employeeRepository;

    public EquipmentService(
            WarehouseEquipmentRepository equipmentRepository,
            WarehouseEquipmentAssignmentRepository assignmentRepository,
            WarehouseEquipmentInspectionRepository inspectionRepository,
            WarehouseEquipmentUsageLogRepository usageLogRepository,
            WarehouseEquipmentScheduleRepository scheduleRepository,
            WarehouseRepository warehouseRepository,
            EmployeeRepository employeeRepository
    ) {
        this.equipmentRepository = equipmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.inspectionRepository = inspectionRepository;
        this.usageLogRepository = usageLogRepository;
        this.scheduleRepository = scheduleRepository;
        this.warehouseRepository = warehouseRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipment> search(
            UUID organisationId,
            UUID warehouseId,
            EquipmentCategory category,
            EquipmentStatus status,
            boolean activeOnly,
            String q
    ) {
        requireOrg(organisationId);
        String nq = q == null || q.isBlank() ? null : q.trim();
        return equipmentRepository.search(organisationId, warehouseId, category, status, activeOnly, nq);
    }

    @Transactional(readOnly = true)
    public WarehouseEquipment get(UUID id) {
        return equipmentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment not found"));
    }

    @Transactional
    public WarehouseEquipment create(
            UUID organisationId,
            UUID warehouseId,
            String code,
            String name,
            String serialNumber,
            EquipmentCategory category,
            EquipmentStatus status,
            String manufacturer,
            String model,
            UUID locationId,
            String locationLabel,
            LocalDate purchaseDate,
            BigDecimal purchaseCost,
            String currency,
            LocalDate nextInspectionAt,
            LocalDate plannedReplacementAt,
            String notes,
            boolean active
    ) {
        requireOrg(organisationId);
        requireWarehouse(warehouseId);
        if (category == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "category is required");
        }
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
        }
        String resolvedCode = code == null || code.isBlank() ? nextEquipmentCode(organisationId) : code.trim();
        if (equipmentRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(organisationId, resolvedCode)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Equipment code already exists");
        }

        WarehouseEquipment e = new WarehouseEquipment();
        e.setOrganisationId(organisationId);
        e.setWarehouseId(warehouseId);
        e.setCode(resolvedCode);
        e.setName(name.trim());
        e.setSerialNumber(blank(serialNumber));
        e.setCategory(category);
        e.setStatus(status == null ? EquipmentStatus.AVAILABLE : status);
        e.setManufacturer(blank(manufacturer));
        e.setModel(blank(model));
        e.setLocationId(locationId);
        e.setLocationLabel(blank(locationLabel));
        e.setPurchaseDate(purchaseDate);
        e.setPurchaseCost(purchaseCost);
        e.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        e.setNextInspectionAt(nextInspectionAt);
        e.setPlannedReplacementAt(plannedReplacementAt);
        e.setNotes(blank(notes));
        e.setActive(active);
        return equipmentRepository.save(e);
    }

    @Transactional
    public WarehouseEquipment update(
            UUID id,
            UUID warehouseId,
            String name,
            String serialNumber,
            EquipmentCategory category,
            EquipmentStatus status,
            String manufacturer,
            String model,
            UUID locationId,
            String locationLabel,
            LocalDate purchaseDate,
            BigDecimal purchaseCost,
            String currency,
            LocalDate lastInspectionAt,
            LocalDate nextInspectionAt,
            LocalDate plannedReplacementAt,
            String notes,
            Boolean active
    ) {
        WarehouseEquipment e = get(id);
        if (warehouseId != null) {
            requireWarehouse(warehouseId);
            e.setWarehouseId(warehouseId);
        }
        if (name != null) {
            if (name.isBlank()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
            }
            e.setName(name.trim());
        }
        if (serialNumber != null) e.setSerialNumber(blank(serialNumber));
        if (category != null) e.setCategory(category);
        if (status != null) e.setStatus(status);
        if (manufacturer != null) e.setManufacturer(blank(manufacturer));
        if (model != null) e.setModel(blank(model));
        if (locationId != null || locationLabel != null) {
            if (locationId != null) e.setLocationId(locationId);
            if (locationLabel != null) e.setLocationLabel(blank(locationLabel));
        }
        if (purchaseDate != null) e.setPurchaseDate(purchaseDate);
        if (purchaseCost != null) e.setPurchaseCost(purchaseCost);
        if (currency != null) e.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        if (lastInspectionAt != null) e.setLastInspectionAt(lastInspectionAt);
        if (nextInspectionAt != null) e.setNextInspectionAt(nextInspectionAt);
        if (plannedReplacementAt != null) e.setPlannedReplacementAt(plannedReplacementAt);
        if (notes != null) e.setNotes(blank(notes));
        if (active != null) e.setActive(active);
        return equipmentRepository.save(e);
    }

    @Transactional
    public void softDelete(UUID id) {
        WarehouseEquipment e = get(id);
        e.setActive(false);
        e.setDeletedAt(Instant.now());
        equipmentRepository.save(e);
    }

    @Transactional
    public WarehouseEquipment assign(UUID equipmentId, UUID employeeId, String notes) {
        WarehouseEquipment e = get(equipmentId);
        if (employeeId != null) {
            employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                    .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        }
        assignmentRepository.findFirstByEquipmentIdAndReleasedAtIsNullOrderByAssignedAtDesc(equipmentId)
                .ifPresent(open -> {
                    open.setReleasedAt(Instant.now());
                    assignmentRepository.save(open);
                });

        WarehouseEquipmentAssignment a = new WarehouseEquipmentAssignment();
        a.setOrganisationId(e.getOrganisationId());
        a.setEquipmentId(equipmentId);
        a.setEmployeeId(employeeId);
        a.setWarehouseId(e.getWarehouseId());
        a.setNotes(blank(notes));
        assignmentRepository.save(a);

        e.setAssigneeEmployeeId(employeeId);
        if (e.getStatus() == EquipmentStatus.AVAILABLE) {
            e.setStatus(EquipmentStatus.IN_USE);
        }
        return equipmentRepository.save(e);
    }

    @Transactional
    public WarehouseEquipment release(UUID equipmentId) {
        WarehouseEquipment e = get(equipmentId);
        assignmentRepository.findFirstByEquipmentIdAndReleasedAtIsNullOrderByAssignedAtDesc(equipmentId)
                .ifPresent(open -> {
                    open.setReleasedAt(Instant.now());
                    assignmentRepository.save(open);
                });
        e.setAssigneeEmployeeId(null);
        if (e.getStatus() == EquipmentStatus.IN_USE
                && usageLogRepository.findFirstByEquipmentIdAndEndedAtIsNullOrderByStartedAtDesc(equipmentId).isEmpty()) {
            e.setStatus(EquipmentStatus.AVAILABLE);
        }
        return equipmentRepository.save(e);
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipmentAssignment> listAssignments(UUID equipmentId) {
        get(equipmentId);
        return assignmentRepository.findByEquipmentIdOrderByAssignedAtDesc(equipmentId);
    }

    @Transactional
    public WarehouseEquipmentInspection recordInspection(
            UUID equipmentId,
            LocalDate inspectedAt,
            EquipmentInspectionResult result,
            String inspectorName,
            LocalDate nextDueAt,
            String notes
    ) {
        WarehouseEquipment e = get(equipmentId);
        if (inspectedAt == null) {
            inspectedAt = LocalDate.now();
        }
        WarehouseEquipmentInspection insp = new WarehouseEquipmentInspection();
        insp.setOrganisationId(e.getOrganisationId());
        insp.setEquipmentId(equipmentId);
        insp.setInspectedAt(inspectedAt);
        insp.setResult(result == null ? EquipmentInspectionResult.PASS : result);
        insp.setInspectorName(blank(inspectorName));
        insp.setNextDueAt(nextDueAt);
        insp.setNotes(blank(notes));
        inspectionRepository.save(insp);

        e.setLastInspectionAt(inspectedAt);
        if (nextDueAt != null) {
            e.setNextInspectionAt(nextDueAt);
        }
        equipmentRepository.save(e);
        return insp;
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipmentInspection> listInspections(UUID equipmentId) {
        get(equipmentId);
        return inspectionRepository.findByEquipmentIdAndDeletedAtIsNullOrderByInspectedAtDesc(equipmentId);
    }

    @Transactional
    public WarehouseEquipmentUsageLog startUsage(UUID equipmentId, UUID employeeId) {
        WarehouseEquipment e = get(equipmentId);
        if (e.getStatus() == EquipmentStatus.MAINTENANCE || e.getStatus() == EquipmentStatus.RETIRED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Equipment cannot be used in current status");
        }
        usageLogRepository.findFirstByEquipmentIdAndEndedAtIsNullOrderByStartedAtDesc(equipmentId)
                .ifPresent(open -> {
                    throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Usage session already open");
                });
        if (employeeId != null) {
            employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                    .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        }
        WarehouseEquipmentUsageLog log = new WarehouseEquipmentUsageLog();
        log.setOrganisationId(e.getOrganisationId());
        log.setEquipmentId(equipmentId);
        log.setEmployeeId(employeeId);
        log.setHourMeterStart(e.getHourMeter());
        usageLogRepository.save(log);
        if (e.getStatus() == EquipmentStatus.AVAILABLE) {
            e.setStatus(EquipmentStatus.IN_USE);
            equipmentRepository.save(e);
        }
        return log;
    }

    @Transactional
    public WarehouseEquipmentUsageLog endUsage(
            UUID equipmentId, UUID usageLogId, BigDecimal hourMeterEnd, String notes
    ) {
        WarehouseEquipment e = get(equipmentId);
        WarehouseEquipmentUsageLog log = usageLogRepository.findById(usageLogId)
                .filter(l -> equipmentId.equals(l.getEquipmentId()))
                .orElseThrow(() -> new ResourceNotFoundException("Usage log not found"));
        if (log.getEndedAt() != null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Usage session already closed");
        }
        Instant now = Instant.now();
        log.setEndedAt(now);
        if (notes != null) {
            log.setNotes(blank(notes));
        }
        BigDecimal end = hourMeterEnd != null ? hourMeterEnd : e.getHourMeter();
        if (log.getHourMeterStart() != null && end.compareTo(log.getHourMeterStart()) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "hourMeterEnd must be >= hourMeterStart");
        }
        log.setHourMeterEnd(end);
        if (log.getHourMeterStart() != null) {
            log.setHoursUsed(end.subtract(log.getHourMeterStart()).setScale(2, RoundingMode.HALF_UP));
        }
        usageLogRepository.save(log);

        if (end.compareTo(e.getHourMeter()) > 0) {
            e.setHourMeter(end);
        }
        if (e.getStatus() == EquipmentStatus.IN_USE
                && usageLogRepository.findFirstByEquipmentIdAndEndedAtIsNullOrderByStartedAtDesc(equipmentId).isEmpty()
                && e.getAssigneeEmployeeId() == null) {
            e.setStatus(EquipmentStatus.AVAILABLE);
        }
        equipmentRepository.save(e);
        return log;
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipmentUsageLog> listUsage(UUID equipmentId) {
        get(equipmentId);
        return usageLogRepository.findByEquipmentIdOrderByStartedAtDesc(equipmentId);
    }

    @Transactional(readOnly = true)
    public List<EquipmentReminderResponse> reminders(UUID organisationId) {
        requireOrg(organisationId);
        LocalDate today = LocalDate.now();
        LocalDate replacementHorizon = today.plusDays(90);
        List<EquipmentReminderResponse> out = new ArrayList<>();

        List<WarehouseEquipment> equipment = equipmentRepository.search(
                organisationId, null, null, null, true, null);
        for (WarehouseEquipment e : equipment) {
            if (e.getNextInspectionAt() != null && !e.getNextInspectionAt().isAfter(today)) {
                out.add(new EquipmentReminderResponse(
                        e.getId(), e.getCode(), e.getName(), "INSPECTION_OVERDUE",
                        e.getNextInspectionAt(), null, true, "Inspection overdue"));
            }
            if (e.getPlannedReplacementAt() != null
                    && !e.getPlannedReplacementAt().isAfter(replacementHorizon)) {
                boolean overdue = !e.getPlannedReplacementAt().isAfter(today);
                out.add(new EquipmentReminderResponse(
                        e.getId(), e.getCode(), e.getName(), "REPLACEMENT_PLANNED",
                        e.getPlannedReplacementAt(), null, overdue,
                        overdue ? "Replacement overdue" : "Replacement within 90 days"));
            }
        }

        List<WarehouseEquipmentSchedule> schedules = scheduleRepository.search(
                organisationId, false, equipmentOrZero(null), true);
        for (WarehouseEquipmentSchedule s : schedules) {
            WarehouseEquipment eq = get(s.getEquipmentId());
            boolean dueByDate = s.getNextDueAt() != null && !s.getNextDueAt().isAfter(today);
            boolean dueByHours = s.getNextDueHours() != null
                    && eq.getHourMeter().compareTo(s.getNextDueHours()) >= 0;
            if (dueByDate || dueByHours) {
                boolean overdue = s.getNextDueAt() != null && s.getNextDueAt().isBefore(today);
                out.add(new EquipmentReminderResponse(
                        eq.getId(), eq.getCode(), eq.getName(), "SCHEDULE_DUE",
                        s.getNextDueAt(), s.getNextDueHours(), overdue, s.getTitle()));
            }
        }
        out.sort((a, b) -> Boolean.compare(b.overdue(), a.overdue()));
        return out;
    }

    private String nextEquipmentCode(UUID organisationId) {
        long next = equipmentRepository.findMaxEqSequence(organisationId) + 1;
        return "EQ-" + String.format(Locale.ROOT, "%05d", next);
    }

    private void requireWarehouse(UUID warehouseId) {
        warehouseRepository.findByIdAndDeletedAtIsNull(warehouseId)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static UUID equipmentOrZero(UUID equipmentId) {
        return equipmentId == null ? new UUID(0L, 0L) : equipmentId;
    }

    private static String blank(String v) {
        return v == null ? "" : v.trim();
    }

    private static String blankTo(String v, String fallback) {
        return v == null || v.isBlank() ? fallback : v.trim();
    }
}