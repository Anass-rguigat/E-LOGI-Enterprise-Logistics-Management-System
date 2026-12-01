package com.company.application.equipment;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;

@Service
public class EquipmentMaintenanceService {

    private static final EnumSet<EquipmentOrderStatus> OPEN = EnumSet.of(
            EquipmentOrderStatus.REQUESTED,
            EquipmentOrderStatus.APPROVED,
            EquipmentOrderStatus.IN_PROGRESS
    );

    private final WarehouseEquipmentScheduleRepository scheduleRepository;
    private final WarehouseEquipmentOrderRepository orderRepository;
    private final WarehouseEquipmentPartRepository partRepository;
    private final WarehouseEquipmentRepository equipmentRepository;
    private final EquipmentService equipmentService;

    public EquipmentMaintenanceService(
            WarehouseEquipmentScheduleRepository scheduleRepository,
            WarehouseEquipmentOrderRepository orderRepository,
            WarehouseEquipmentPartRepository partRepository,
            WarehouseEquipmentRepository equipmentRepository,
            EquipmentService equipmentService
    ) {
        this.scheduleRepository = scheduleRepository;
        this.orderRepository = orderRepository;
        this.partRepository = partRepository;
        this.equipmentRepository = equipmentRepository;
        this.equipmentService = equipmentService;
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipmentSchedule> listSchedules(
            UUID organisationId, UUID equipmentId, boolean activeOnly
    ) {
        requireOrg(organisationId);
        return scheduleRepository.search(
                organisationId, equipmentId != null, equipmentOrZero(equipmentId), activeOnly);
    }

    @Transactional(readOnly = true)
    public WarehouseEquipmentSchedule getSchedule(UUID id) {
        return scheduleRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance schedule not found"));
    }

    @Transactional
    public WarehouseEquipmentSchedule createSchedule(
            UUID organisationId,
            UUID equipmentId,
            String title,
            EquipmentScheduleType scheduleType,
            BigDecimal intervalHours,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneHours,
            String notes,
            boolean active
    ) {
        requireOrg(organisationId);
        WarehouseEquipment equipment = requireEquipment(organisationId, equipmentId);
        if ((intervalHours == null || intervalHours.compareTo(BigDecimal.ZERO) <= 0)
                && (intervalDays == null || intervalDays <= 0)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Set intervalHours and/or intervalDays");
        }
        WarehouseEquipmentSchedule s = new WarehouseEquipmentSchedule();
        s.setOrganisationId(organisationId);
        s.setEquipmentId(equipmentId);
        s.setTitle(requireTitle(title));
        s.setScheduleType(scheduleType == null ? EquipmentScheduleType.PREVENTIVE : scheduleType);
        s.setIntervalHours(positiveOrNull(intervalHours));
        s.setIntervalDays(positiveOrNull(intervalDays));
        s.setLastDoneAt(lastDoneAt);
        s.setLastDoneHours(lastDoneHours != null ? lastDoneHours : equipment.getHourMeter());
        s.setNotes(blank(notes));
        s.setActive(active);
        recomputeNextDue(s, equipment);
        return scheduleRepository.save(s);
    }

    @Transactional
    public WarehouseEquipmentSchedule updateSchedule(
            UUID id,
            String title,
            EquipmentScheduleType scheduleType,
            BigDecimal intervalHours,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneHours,
            Boolean active,
            String notes
    ) {
        WarehouseEquipmentSchedule s = getSchedule(id);
        WarehouseEquipment equipment = equipmentService.get(s.getEquipmentId());
        if (title != null) s.setTitle(requireTitle(title));
        if (scheduleType != null) s.setScheduleType(scheduleType);
        if (intervalHours != null) s.setIntervalHours(positiveOrNull(intervalHours));
        if (intervalDays != null) s.setIntervalDays(positiveOrNull(intervalDays));
        if (lastDoneAt != null) s.setLastDoneAt(lastDoneAt);
        if (lastDoneHours != null) s.setLastDoneHours(lastDoneHours);
        if (active != null) s.setActive(active);
        if (notes != null) s.setNotes(blank(notes));
        recomputeNextDue(s, equipment);
        return scheduleRepository.save(s);
    }

    @Transactional
    public void softDeleteSchedule(UUID id) {
        WarehouseEquipmentSchedule s = getSchedule(id);
        s.setDeletedAt(Instant.now());
        s.setActive(false);
        scheduleRepository.save(s);
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipmentOrder> listOrders(
            UUID organisationId, UUID equipmentId, EquipmentOrderStatus status
    ) {
        requireOrg(organisationId);
        return orderRepository.search(
                organisationId, equipmentId != null, equipmentOrZero(equipmentId), status);
    }

    @Transactional(readOnly = true)
    public WarehouseEquipmentOrder getOrder(UUID id) {
        return orderRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Equipment order not found"));
    }

    @Transactional
    public WarehouseEquipmentOrder createOrder(
            UUID organisationId,
            UUID equipmentId,
            UUID scheduleId,
            EquipmentOrderType orderType,
            EquipmentPriority priority,
            String title,
            String description,
            boolean immobilize,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal hourMeterAtService,
            String vendorName,
            String notes
    ) {
        requireOrg(organisationId);
        WarehouseEquipment equipment = requireEquipment(organisationId, equipmentId);
        if (scheduleId != null) {
            WarehouseEquipmentSchedule schedule = getSchedule(scheduleId);
            if (!organisationId.equals(schedule.getOrganisationId())
                    || !equipmentId.equals(schedule.getEquipmentId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Schedule mismatch");
            }
        }

        WarehouseEquipmentOrder order = new WarehouseEquipmentOrder();
        order.setOrganisationId(organisationId);
        order.setNumber(nextOrderNumber());
        order.setEquipmentId(equipmentId);
        order.setScheduleId(scheduleId);
        order.setOrderType(orderType == null ? EquipmentOrderType.REQUEST : orderType);
        order.setStatus(EquipmentOrderStatus.REQUESTED);
        order.setPriority(priority == null ? EquipmentPriority.NORMAL : priority);
        order.setTitle(requireTitle(title));
        order.setDescription(blank(description));
        order.setImmobilize(immobilize);
        order.setLaborCost(nonNeg(laborCost));
        order.setOtherCost(nonNeg(otherCost));
        order.setPartsCost(BigDecimal.ZERO);
        order.setTotalCost(order.getLaborCost().add(order.getOtherCost()));
        order.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        order.setHourMeterAtService(
                hourMeterAtService != null ? hourMeterAtService : equipment.getHourMeter());
        order.setVendorName(blank(vendorName));
        order.setNotes(blank(notes));

        if (immobilize) {
            immobilize(equipment);
            order.setWasImmobilized(true);
        }
        return orderRepository.save(order);
    }

    @Transactional
    public WarehouseEquipmentOrder updateOrder(
            UUID id,
            EquipmentOrderType orderType,
            EquipmentPriority priority,
            String title,
            String description,
            Boolean immobilize,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal hourMeterAtService,
            String vendorName,
            String notes
    ) {
        WarehouseEquipmentOrder order = getOrder(id);
        if (order.getStatus() == EquipmentOrderStatus.COMPLETED
                || order.getStatus() == EquipmentOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        if (orderType != null) order.setOrderType(orderType);
        if (priority != null) order.setPriority(priority);
        if (title != null) order.setTitle(requireTitle(title));
        if (description != null) order.setDescription(blank(description));
        if (laborCost != null) order.setLaborCost(nonNeg(laborCost));
        if (otherCost != null) order.setOtherCost(nonNeg(otherCost));
        if (currency != null) order.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        if (hourMeterAtService != null) order.setHourMeterAtService(hourMeterAtService);
        if (vendorName != null) order.setVendorName(blank(vendorName));
        if (notes != null) order.setNotes(blank(notes));
        recalculateOrderCosts(order);

        if (immobilize != null && immobilize && !order.isWasImmobilized()) {
            immobilize(equipmentService.get(order.getEquipmentId()));
            order.setImmobilize(true);
            order.setWasImmobilized(true);
        }
        return orderRepository.save(order);
    }

    @Transactional
    public WarehouseEquipmentOrder advanceOrder(UUID id, EquipmentOrderStatus target) {
        WarehouseEquipmentOrder order = getOrder(id);
        if (target == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "status is required");
        }
        if (order.getStatus() == EquipmentOrderStatus.COMPLETED
                || order.getStatus() == EquipmentOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        if (target == EquipmentOrderStatus.APPROVED
                && order.getStatus() != EquipmentOrderStatus.REQUESTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only requested orders can be approved");
        }
        if (target == EquipmentOrderStatus.IN_PROGRESS
                && order.getStatus() != EquipmentOrderStatus.APPROVED
                && order.getStatus() != EquipmentOrderStatus.REQUESTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot start order in current status");
        }
        if (target == EquipmentOrderStatus.COMPLETED) {
            completeOrder(order);
            return getOrder(id);
        }
        if (target == EquipmentOrderStatus.CANCELLED) {
            cancelOrder(order);
            return getOrder(id);
        }
        if (target == EquipmentOrderStatus.IN_PROGRESS) {
            if (order.getStartedAt() == null) {
                order.setStartedAt(Instant.now());
            }
            if (order.isImmobilize() && !order.isWasImmobilized()) {
                immobilize(equipmentService.get(order.getEquipmentId()));
                order.setWasImmobilized(true);
            }
        }
        order.setStatus(target);
        return orderRepository.save(order);
    }

    @Transactional
    public WarehouseEquipmentPart addPart(
            UUID orderId, String partCode, String partName, BigDecimal quantity, BigDecimal unitCost, String notes
    ) {
        WarehouseEquipmentOrder order = getOrder(orderId);
        if (order.getStatus() == EquipmentOrderStatus.COMPLETED
                || order.getStatus() == EquipmentOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        if (partName == null || partName.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "partName is required");
        }
        BigDecimal qty = quantity == null ? BigDecimal.ONE : nonNeg(quantity);
        if (qty.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "quantity must be > 0");
        }
        BigDecimal unit = nonNeg(unitCost);
        WarehouseEquipmentPart part = new WarehouseEquipmentPart();
        part.setOrganisationId(order.getOrganisationId());
        part.setOrderId(orderId);
        part.setPartCode(blank(partCode));
        part.setPartName(partName.trim());
        part.setQuantity(qty);
        part.setUnitCost(unit);
        part.setTotalCost(qty.multiply(unit).setScale(2, RoundingMode.HALF_UP));
        part.setNotes(blank(notes));
        WarehouseEquipmentPart saved = partRepository.save(part);
        recalculateOrderCosts(order);
        orderRepository.save(order);
        return saved;
    }

    @Transactional
    public void removePart(UUID partId) {
        WarehouseEquipmentPart part = partRepository.findByIdAndDeletedAtIsNull(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found"));
        WarehouseEquipmentOrder order = getOrder(part.getOrderId());
        if (order.getStatus() == EquipmentOrderStatus.COMPLETED
                || order.getStatus() == EquipmentOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        part.setDeletedAt(Instant.now());
        partRepository.save(part);
        recalculateOrderCosts(order);
        orderRepository.save(order);
    }

    @Transactional(readOnly = true)
    public List<WarehouseEquipmentPart> listParts(UUID orderId) {
        getOrder(orderId);
        return partRepository.findByOrderIdAndDeletedAtIsNullOrderByCreatedAtAsc(orderId);
    }

    private void completeOrder(WarehouseEquipmentOrder order) {
        order.setStatus(EquipmentOrderStatus.COMPLETED);
        order.setCompletedAt(Instant.now());
        if (order.getStartedAt() == null) {
            order.setStartedAt(order.getCompletedAt());
        }
        recalculateOrderCosts(order);
        orderRepository.save(order);

        WarehouseEquipment equipment = equipmentService.get(order.getEquipmentId());
        BigDecimal hours = order.getHourMeterAtService() != null
                ? order.getHourMeterAtService()
                : equipment.getHourMeter();
        if (hours.compareTo(equipment.getHourMeter()) > 0) {
            equipment.setHourMeter(hours);
            equipmentRepository.save(equipment);
        }

        if (order.getScheduleId() != null) {
            WarehouseEquipmentSchedule schedule = getSchedule(order.getScheduleId());
            schedule.setLastDoneAt(LocalDate.now());
            schedule.setLastDoneHours(hours);
            recomputeNextDue(schedule, equipment);
            scheduleRepository.save(schedule);
        }

        if (order.isWasImmobilized()) {
            maybeReturnToService(order.getEquipmentId());
        }
    }

    private void cancelOrder(WarehouseEquipmentOrder order) {
        order.setStatus(EquipmentOrderStatus.CANCELLED);
        orderRepository.save(order);
        if (order.isWasImmobilized()) {
            maybeReturnToService(order.getEquipmentId());
        }
    }

    private void immobilize(WarehouseEquipment equipment) {
        equipment.setStatus(EquipmentStatus.MAINTENANCE);
        equipmentRepository.save(equipment);
    }

    private void maybeReturnToService(UUID equipmentId) {
        long remaining = orderRepository.countByEquipmentIdAndStatusInAndDeletedAtIsNull(
                equipmentId, List.copyOf(OPEN));
        if (remaining == 0) {
            WarehouseEquipment equipment = equipmentService.get(equipmentId);
            if (equipment.getStatus() == EquipmentStatus.MAINTENANCE) {
                equipment.setStatus(EquipmentStatus.AVAILABLE);
                equipmentRepository.save(equipment);
            }
        }
    }

    private void recalculateOrderCosts(WarehouseEquipmentOrder order) {
        BigDecimal parts = partRepository.findByOrderIdAndDeletedAtIsNullOrderByCreatedAtAsc(order.getId())
                .stream()
                .map(WarehouseEquipmentPart::getTotalCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        order.setPartsCost(parts);
        order.setTotalCost(order.getLaborCost().add(order.getOtherCost()).add(parts));
    }

    private void recomputeNextDue(WarehouseEquipmentSchedule s, WarehouseEquipment equipment) {
        LocalDate baseDate = s.getLastDoneAt() != null ? s.getLastDoneAt() : LocalDate.now();
        BigDecimal baseHours = s.getLastDoneHours() != null
                ? s.getLastDoneHours()
                : equipment.getHourMeter();
        if (s.getIntervalDays() != null && s.getIntervalDays() > 0) {
            s.setNextDueAt(baseDate.plusDays(s.getIntervalDays()));
        } else {
            s.setNextDueAt(null);
        }
        if (s.getIntervalHours() != null && s.getIntervalHours().compareTo(BigDecimal.ZERO) > 0) {
            s.setNextDueHours(baseHours.add(s.getIntervalHours()));
        } else {
            s.setNextDueHours(null);
        }
    }

    private String nextOrderNumber() {
        long next = orderRepository.findMaxOrderSequence() + 1;
        return "EQO-" + String.format(Locale.ROOT, "%05d", next);
    }

    private WarehouseEquipment requireEquipment(UUID organisationId, UUID equipmentId) {
        WarehouseEquipment equipment = equipmentService.get(equipmentId);
        if (!organisationId.equals(equipment.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        return equipment;
    }

    private static UUID equipmentOrZero(UUID equipmentId) {
        return equipmentId == null ? new UUID(0L, 0L) : equipmentId;
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String requireTitle(String title) {
        if (title == null || title.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
        }
        return title.trim();
    }

    private static String blank(String v) {
        return v == null ? "" : v.trim();
    }

    private static String blankTo(String v, String fallback) {
        return v == null || v.isBlank() ? fallback : v.trim();
    }

    private static BigDecimal nonNeg(BigDecimal v) {
        if (v == null) return BigDecimal.ZERO;
        if (v.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cost must be >= 0");
        }
        return v;
    }

    private static BigDecimal positiveOrNull(BigDecimal v) {
        if (v == null || v.compareTo(BigDecimal.ZERO) <= 0) return null;
        return v;
    }

    private static Integer positiveOrNull(Integer v) {
        if (v == null || v <= 0) return null;
        return v;
    }
}