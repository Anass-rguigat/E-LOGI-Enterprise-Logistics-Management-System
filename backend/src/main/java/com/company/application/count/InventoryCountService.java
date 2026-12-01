package com.company.application.count;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;
import com.company.application.inventory.InventoryCommands.AdjustCommand;
import com.company.application.inventory.InventoryService;
import com.company.application.inventory.StockBalance;
import com.company.application.inventory.StockBalanceRepository;
import com.company.application.inventory.StockMovement;
import com.company.application.location.StorageLocation;
import com.company.application.location.WarehouseStructureService;
import com.company.application.warehouse.WarehouseService;

@Service
public class InventoryCountService {

    public static final String DOCUMENT_TYPE = "INVENTORY_COUNT";

    private final InventoryCountRepository countRepository;
    private final InventoryCountLineRepository lineRepository;
    private final InventoryCountAssignmentRepository assignmentRepository;
    private final WarehouseService warehouseService;
    private final WarehouseStructureService structureService;
    private final InventoryService inventoryService;
    private final StockBalanceRepository balanceRepository;
    private final EmployeeRepository employeeRepository;

    public InventoryCountService(
            InventoryCountRepository countRepository,
            InventoryCountLineRepository lineRepository,
            InventoryCountAssignmentRepository assignmentRepository,
            WarehouseService warehouseService,
            WarehouseStructureService structureService,
            InventoryService inventoryService,
            StockBalanceRepository balanceRepository,
            EmployeeRepository employeeRepository
    ) {
        this.countRepository = countRepository;
        this.lineRepository = lineRepository;
        this.assignmentRepository = assignmentRepository;
        this.warehouseService = warehouseService;
        this.structureService = structureService;
        this.inventoryService = inventoryService;
        this.balanceRepository = balanceRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<InventoryCount> search(
            String q,
            UUID warehouseId,
            InventoryCountStatus status,
            InventoryCountScope countScope
    ) {
        return countRepository.search(normalizeQ(q), warehouseId, status, countScope);
    }

    @Transactional(readOnly = true)
    public InventoryCount get(UUID id) {
        return countRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory count not found"));
    }

    @Transactional(readOnly = true)
    public List<InventoryCountLine> listLines(UUID countId) {
        get(countId);
        return lineRepository.findByCountIdOrderByLineNoAsc(countId);
    }

    @Transactional(readOnly = true)
    public List<InventoryCountAssignment> listAssignments(UUID countId) {
        get(countId);
        return assignmentRepository.findByCountIdOrderByAssignedAtAsc(countId);
    }

    @Transactional(readOnly = true)
    public List<StockMovement> listLedger(UUID countId) {
        get(countId);
        return inventoryService.listMovementsByDocument(DOCUMENT_TYPE, countId);
    }

    @Transactional
    public InventoryCount create(
            UUID warehouseId,
            InventoryCountScope countScope,
            InventoryCountMode countMode,
            boolean blindCount,
            UUID scopeZoneId,
            String notes,
            UUID actorUserId
    ) {
        if (countScope == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "countScope is required");
        }
        if (countMode == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "countMode is required");
        }
        warehouseService.requireActive(warehouseId);
        if (scopeZoneId != null) {
            structureService.getZone(scopeZoneId);
        }

        InventoryCount count = new InventoryCount();
        count.setNumber(nextNumber());
        count.setWarehouseId(warehouseId);
        count.setCountScope(countScope);
        count.setCountMode(countMode);
        count.setBlindCount(blindCount);
        count.setScopeZoneId(scopeZoneId);
        count.setNotes(blankToEmpty(notes));
        count.setStatus(InventoryCountStatus.DRAFT);
        count.setCreatedByUserId(actorUserId);
        return countRepository.save(count);
    }

    @Transactional
    public InventoryCount updateHeader(UUID id, String notes, Boolean blindCount, UUID scopeZoneId) {
        InventoryCount count = get(id);
        requireDraft(count);
        if (notes != null) {
            count.setNotes(blankToEmpty(notes));
        }
        if (blindCount != null) {
            count.setBlindCount(blindCount);
        }
        if (scopeZoneId != null) {
            structureService.getZone(scopeZoneId);
            count.setScopeZoneId(scopeZoneId);
        }
        return countRepository.save(count);
    }

    @Transactional
    public List<InventoryCountLine> generateLines(
            UUID countId,
            List<UUID> productIds,
            List<UUID> locationIds
    ) {
        InventoryCount count = get(countId);
        requireDraft(count);
        warehouseService.requireActive(count.getWarehouseId());

        if (count.getCountScope() != InventoryCountScope.FULL
                && (productIds == null || productIds.isEmpty())
                && (locationIds == null || locationIds.isEmpty())
                && count.getScopeZoneId() == null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "PARTIAL/CYCLE counts require productIds, locationIds, or scopeZoneId");
        }

        Set<UUID> productFilter = productIds == null || productIds.isEmpty()
                ? null
                : new HashSet<>(productIds);
        Set<UUID> locationFilter = locationIds == null || locationIds.isEmpty()
                ? null
                : new HashSet<>(locationIds);

        if (count.getScopeZoneId() != null) {
            List<UUID> zoneLocs = balanceRepository.findLocationIdsByWarehouseAndZone(
                    count.getWarehouseId(), count.getScopeZoneId());
            Set<UUID> zoneSet = new HashSet<>(zoneLocs);
            if (locationFilter == null) {
                locationFilter = zoneSet;
            } else {
                locationFilter.retainAll(zoneSet);
            }
            if (locationFilter.isEmpty()) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "No locations found for scope zone");
            }
        }

        List<StockBalance> balances = balanceRepository.search(
                count.getWarehouseId(), null, null, null);
        lineRepository.deleteByCountId(countId);

        int lineNo = 1;
        for (StockBalance balance : balances) {
            if (productFilter != null && !productFilter.contains(balance.getProductId())) {
                continue;
            }
            if (locationFilter != null && !locationFilter.contains(balance.getLocationId())) {
                continue;
            }
            InventoryCountLine line = new InventoryCountLine();
            line.setCountId(countId);
            line.setLineNo(lineNo++);
            line.setProductId(balance.getProductId());
            line.setLocationId(balance.getLocationId());
            line.setLotId(balance.getLotId());
            line.setSystemQty(balance.getQtyOnHand());
            lineRepository.save(line);
        }
        if (lineNo == 1) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "No stock balances matched count scope");
        }
        count.setFrozenAt(Instant.now());
        countRepository.save(count);
        return lineRepository.findByCountIdOrderByLineNoAsc(countId);
    }

    @Transactional
    public InventoryCountLine upsertLineCountedQty(
            UUID countId,
            UUID lineId,
            BigDecimal countedQty,
            String serialCodes,
            String notes,
            UUID countedByEmployeeId
    ) {
        InventoryCount count = get(countId);
        requireDraft(count);
        InventoryCountLine line = lineRepository.findByIdAndCountId(lineId, countId)
                .orElseThrow(() -> new ResourceNotFoundException("Count line not found"));
        if (countedQty == null || countedQty.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "countedQty must be >= 0");
        }
        if (countedByEmployeeId != null) {
            requireEmployeeInWarehouse(countedByEmployeeId, count.getWarehouseId());
        }
        line.setCountedQty(countedQty);
        if (serialCodes != null) {
            line.setSerialCodes(blankToEmpty(serialCodes));
        }
        if (notes != null) {
            line.setNotes(blankToEmpty(notes));
        }
        line.setCountedAt(Instant.now());
        line.setCountedByEmployeeId(countedByEmployeeId);
        return lineRepository.save(line);
    }

    @Transactional
    public InventoryCountLine addManualLine(
            UUID countId,
            UUID productId,
            UUID locationId,
            UUID lotId,
            BigDecimal systemQty
    ) {
        InventoryCount count = get(countId);
        requireDraft(count);
        warehouseService.requireActive(count.getWarehouseId());
        StorageLocation location = structureService.getLocation(locationId);
        if (!location.getWarehouseId().equals(count.getWarehouseId())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Location does not belong to warehouse");
        }
        int next = (int) lineRepository.countByCountId(countId) + 1;
        InventoryCountLine line = new InventoryCountLine();
        line.setCountId(countId);
        line.setLineNo(next);
        line.setProductId(productId);
        line.setLocationId(locationId);
        line.setLotId(lotId);
        line.setSystemQty(systemQty == null ? BigDecimal.ZERO : systemQty);
        return lineRepository.save(line);
    }

    @Transactional
    public InventoryCountAssignment assign(
            UUID countId,
            UUID employeeId,
            CountAssignmentRole role,
            UUID locationId,
            UUID zoneId
    ) {
        InventoryCount count = get(countId);
        requireDraft(count);
        requireEmployeeInWarehouse(employeeId, count.getWarehouseId());
        if (locationId != null) {
            StorageLocation location = structureService.getLocation(locationId);
            if (!location.getWarehouseId().equals(count.getWarehouseId())) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Location does not belong to warehouse");
            }
        }
        if (zoneId != null) {
            structureService.getZone(zoneId);
        }
        InventoryCountAssignment assignment = new InventoryCountAssignment();
        assignment.setCountId(countId);
        assignment.setEmployeeId(employeeId);
        assignment.setRole(role == null ? CountAssignmentRole.COUNTER : role);
        assignment.setLocationId(locationId);
        assignment.setZoneId(zoneId);
        assignment.setStatus(CountAssignmentStatus.OPEN);
        return assignmentRepository.save(assignment);
    }

    @Transactional
    public void removeAssignment(UUID countId, UUID assignmentId) {
        InventoryCount count = get(countId);
        requireDraft(count);
        InventoryCountAssignment assignment = assignmentRepository.findByIdAndCountId(assignmentId, countId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        assignmentRepository.delete(assignment);
    }

    @Transactional
    public InventoryCount validate(UUID id, UUID actorUserId) {
        InventoryCount count = get(id);
        if (count.getStatus() != InventoryCountStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only DRAFT can be validated");
        }
        warehouseService.requireActive(count.getWarehouseId());
        List<InventoryCountLine> lines = lineRepository.findByCountIdOrderByLineNoAsc(id);
        if (lines.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Count has no lines");
        }
        Instant now = Instant.now();
        for (InventoryCountLine line : lines) {
            if (line.getCountedQty() == null) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "Line " + line.getLineNo() + " is missing countedQty");
            }
            // Refresh system snapshot at validate when not yet frozen or for accuracy.
            StockBalance balance = balanceRepository.findGrain(
                    count.getWarehouseId(),
                    line.getLocationId(),
                    line.getProductId(),
                    line.getLotId()
            ).orElse(null);
            BigDecimal system = balance == null ? BigDecimal.ZERO : balance.getQtyOnHand();
            line.setSystemQty(system);
            BigDecimal variance = line.getCountedQty().subtract(system);
            line.setVarianceQty(variance);
            int cmp = variance.compareTo(BigDecimal.ZERO);
            if (cmp == 0) {
                line.setDiscrepancyType(CountDiscrepancyType.MATCH);
            } else if (cmp > 0) {
                line.setDiscrepancyType(CountDiscrepancyType.OVER);
            } else {
                line.setDiscrepancyType(CountDiscrepancyType.SHORT);
            }
            lineRepository.save(line);
        }
        count.setFrozenAt(now);
        count.setStatus(InventoryCountStatus.VALIDATED);
        count.setValidatedAt(now);
        count.setValidatedByUserId(actorUserId);
        return countRepository.save(count);
    }

    @Transactional
    public InventoryCount approve(UUID id, UUID actorUserId) {
        InventoryCount count = get(id);
        if (count.getStatus() != InventoryCountStatus.VALIDATED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only VALIDATED can be approved");
        }
        warehouseService.requireActive(count.getWarehouseId());
        count.setStatus(InventoryCountStatus.APPROVED);
        count.setApprovedAt(Instant.now());
        count.setApprovedByUserId(actorUserId);
        return countRepository.save(count);
    }

    @Transactional
    public InventoryCount post(UUID id, UUID actorUserId) {
        InventoryCount count = get(id);
        if (count.getStatus() != InventoryCountStatus.APPROVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only APPROVED can be posted");
        }
        warehouseService.requireActive(count.getWarehouseId());
        List<InventoryCountLine> lines = lineRepository.findByCountIdOrderByLineNoAsc(id);
        for (InventoryCountLine line : lines) {
            if (line.getVarianceQty() == null || line.getVarianceQty().compareTo(BigDecimal.ZERO) == 0) {
                continue;
            }
            inventoryService.adjust(new AdjustCommand(
                    count.getWarehouseId(),
                    line.getLocationId(),
                    line.getProductId(),
                    line.getLotId(),
                    line.getVarianceQty(),
                    "Count variance " + count.getNumber() + " L" + line.getLineNo(),
                    count.getNumber(),
                    actorUserId,
                    DOCUMENT_TYPE,
                    count.getId()
            ));
        }
        count.setStatus(InventoryCountStatus.POSTED);
        count.setPostedAt(Instant.now());
        count.setPostedByUserId(actorUserId);
        return countRepository.save(count);
    }

    @Transactional
    public InventoryCount cancel(UUID id, String cancelReason, UUID actorUserId) {
        InventoryCount count = get(id);
        if (count.getStatus() == InventoryCountStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Already cancelled");
        }
        warehouseService.requireActive(count.getWarehouseId());

        if (count.getStatus() == InventoryCountStatus.POSTED) {
            List<InventoryCountLine> lines = lineRepository.findByCountIdOrderByLineNoAsc(id);
            for (InventoryCountLine line : lines) {
                if (line.getVarianceQty() == null || line.getVarianceQty().compareTo(BigDecimal.ZERO) == 0) {
                    continue;
                }
                inventoryService.reverseAdjust(new AdjustCommand(
                        count.getWarehouseId(),
                        line.getLocationId(),
                        line.getProductId(),
                        line.getLotId(),
                        line.getVarianceQty(),
                        "Cancel reverse " + count.getNumber() + " L" + line.getLineNo(),
                        count.getNumber(),
                        actorUserId,
                        DOCUMENT_TYPE,
                        count.getId()
                ));
            }
        }

        count.setStatus(InventoryCountStatus.CANCELLED);
        count.setCancelledAt(Instant.now());
        count.setCancelledByUserId(actorUserId);
        count.setCancelReason(blankToEmpty(cancelReason));
        return countRepository.save(count);
    }

    private Employee requireEmployeeInWarehouse(UUID employeeId, UUID warehouseId) {
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee is not ACTIVE");
        }
        if (employee.getWarehouseId() == null || !employee.getWarehouseId().equals(warehouseId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Employee is not assigned to this warehouse");
        }
        return employee;
    }

    private void requireDraft(InventoryCount count) {
        if (count.getStatus() != InventoryCountStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Count is not DRAFT");
        }
    }

    private String nextNumber() {
        long next = countRepository.findMaxNumberSequence() + 1;
        return String.format(Locale.ROOT, "CNT-%05d", next);
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }
}
