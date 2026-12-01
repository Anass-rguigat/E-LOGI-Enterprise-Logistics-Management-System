package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.tms.web.TmsDtos.MaintenanceReminderResponse;

@Service
public class TmsMaintenanceService {

    private static final EnumSet<TmsMaintOrderStatus> OPEN = EnumSet.of(
            TmsMaintOrderStatus.REQUESTED,
            TmsMaintOrderStatus.APPROVED,
            TmsMaintOrderStatus.IN_PROGRESS
    );

    private final TmsMaintenanceScheduleRepository scheduleRepository;
    private final TmsMaintenanceOrderRepository orderRepository;
    private final TmsMaintenancePartRepository partRepository;
    private final TmsFleetService fleetService;
    private final TmsVehicleRepository vehicleRepository;

    public TmsMaintenanceService(
            TmsMaintenanceScheduleRepository scheduleRepository,
            TmsMaintenanceOrderRepository orderRepository,
            TmsMaintenancePartRepository partRepository,
            TmsFleetService fleetService,
            TmsVehicleRepository vehicleRepository
    ) {
        this.scheduleRepository = scheduleRepository;
        this.orderRepository = orderRepository;
        this.partRepository = partRepository;
        this.fleetService = fleetService;
        this.vehicleRepository = vehicleRepository;
    }

    // --- Schedules (preventive / planning) ---

    @Transactional(readOnly = true)
    public List<TmsMaintenanceSchedule> listSchedules(UUID organisationId, UUID vehicleId, boolean activeOnly) {
        requireOrg(organisationId);
        return scheduleRepository.search(
                organisationId, vehicleId != null, vehicleOrZero(vehicleId), activeOnly);
    }

    @Transactional(readOnly = true)
    public TmsMaintenanceSchedule getSchedule(UUID id) {
        return scheduleRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance schedule not found"));
    }

    @Transactional
    public TmsMaintenanceSchedule createSchedule(
            UUID organisationId,
            UUID vehicleId,
            String title,
            TmsMaintScheduleType scheduleType,
            BigDecimal intervalKm,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneOdometerKm,
            String notes,
            boolean active
    ) {
        requireOrg(organisationId);
        TmsVehicle vehicle = requireVehicle(organisationId, vehicleId);
        if ((intervalKm == null || intervalKm.compareTo(BigDecimal.ZERO) <= 0)
                && (intervalDays == null || intervalDays <= 0)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Set intervalKm and/or intervalDays");
        }
        TmsMaintenanceSchedule s = new TmsMaintenanceSchedule();
        s.setOrganisationId(organisationId);
        s.setVehicleId(vehicleId);
        s.setTitle(requireTitle(title));
        s.setScheduleType(scheduleType == null ? TmsMaintScheduleType.PREVENTIVE : scheduleType);
        s.setIntervalKm(positiveOrNull(intervalKm));
        s.setIntervalDays(positiveOrNull(intervalDays));
        s.setLastDoneAt(lastDoneAt);
        s.setLastDoneOdometerKm(lastDoneOdometerKm != null ? lastDoneOdometerKm : vehicle.getOdometerKm());
        s.setNotes(blank(notes));
        s.setActive(active);
        recomputeNextDue(s, vehicle);
        return scheduleRepository.save(s);
    }

    @Transactional
    public TmsMaintenanceSchedule updateSchedule(
            UUID id,
            String title,
            TmsMaintScheduleType scheduleType,
            BigDecimal intervalKm,
            Integer intervalDays,
            LocalDate lastDoneAt,
            BigDecimal lastDoneOdometerKm,
            Boolean active,
            String notes
    ) {
        TmsMaintenanceSchedule s = getSchedule(id);
        TmsVehicle vehicle = fleetService.getVehicle(s.getVehicleId());
        if (title != null) s.setTitle(requireTitle(title));
        if (scheduleType != null) s.setScheduleType(scheduleType);
        if (intervalKm != null) s.setIntervalKm(positiveOrNull(intervalKm));
        if (intervalDays != null) s.setIntervalDays(positiveOrNull(intervalDays));
        if (lastDoneAt != null) s.setLastDoneAt(lastDoneAt);
        if (lastDoneOdometerKm != null) s.setLastDoneOdometerKm(lastDoneOdometerKm);
        if (active != null) s.setActive(active);
        if (notes != null) s.setNotes(blank(notes));
        recomputeNextDue(s, vehicle);
        return scheduleRepository.save(s);
    }

    @Transactional
    public void softDeleteSchedule(UUID id) {
        TmsMaintenanceSchedule s = getSchedule(id);
        s.setDeletedAt(Instant.now());
        s.setActive(false);
        scheduleRepository.save(s);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceReminderResponse> reminders(UUID organisationId, int withinDays) {
        requireOrg(organisationId);
        int days = withinDays <= 0 ? 14 : withinDays;
        LocalDate horizon = LocalDate.now().plusDays(days);
        List<TmsMaintenanceSchedule> schedules = scheduleRepository.search(
                organisationId, false, vehicleOrZero(null), true);
        List<MaintenanceReminderResponse> out = new ArrayList<>();
        for (TmsMaintenanceSchedule s : schedules) {
            TmsVehicle v = fleetService.getVehicle(s.getVehicleId());
            boolean dueByDate = s.getNextDueAt() != null && !s.getNextDueAt().isAfter(horizon);
            boolean dueByKm = s.getNextDueOdometerKm() != null
                    && v.getOdometerKm().compareTo(s.getNextDueOdometerKm()) >= 0;
            boolean overdueDate = s.getNextDueAt() != null && s.getNextDueAt().isBefore(LocalDate.now());
            boolean overdueKm = s.getNextDueOdometerKm() != null
                    && v.getOdometerKm().compareTo(s.getNextDueOdometerKm()) > 0;
            if (dueByDate || dueByKm) {
                out.add(new MaintenanceReminderResponse(
                        s.getId(),
                        s.getVehicleId(),
                        s.getTitle(),
                        s.getScheduleType(),
                        s.getNextDueAt(),
                        s.getNextDueOdometerKm(),
                        v.getOdometerKm(),
                        overdueDate || overdueKm
                ));
            }
        }
        out.sort((a, b) -> Boolean.compare(b.overdue(), a.overdue()));
        return out;
    }

    // --- Orders (requests / repairs / preventive work) ---

    @Transactional(readOnly = true)
    public List<TmsMaintenanceOrder> listOrders(
            UUID organisationId, UUID vehicleId, TmsMaintOrderStatus status, String q
    ) {
        requireOrg(organisationId);
        String nq = q == null || q.isBlank() ? null : q.trim();
        return orderRepository.search(
                organisationId, vehicleId != null, vehicleOrZero(vehicleId), status, nq);
    }

    @Transactional(readOnly = true)
    public TmsMaintenanceOrder getOrder(UUID id) {
        return orderRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance order not found"));
    }

    @Transactional
    public TmsMaintenanceOrder createOrder(
            UUID organisationId,
            UUID vehicleId,
            UUID scheduleId,
            UUID requestedByDriverId,
            TmsMaintOrderType orderType,
            TmsPriority priority,
            String title,
            String description,
            boolean immobilizeVehicle,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal odometerAtService,
            String vendorName,
            String notes
    ) {
        requireOrg(organisationId);
        TmsVehicle vehicle = requireVehicle(organisationId, vehicleId);
        if (scheduleId != null) {
            TmsMaintenanceSchedule schedule = getSchedule(scheduleId);
            if (!organisationId.equals(schedule.getOrganisationId())
                    || !vehicleId.equals(schedule.getVehicleId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Schedule mismatch");
            }
        }
        if (requestedByDriverId != null) {
            TmsDriver driver = fleetService.getDriver(requestedByDriverId);
            if (!organisationId.equals(driver.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
            }
        }

        TmsMaintenanceOrder order = new TmsMaintenanceOrder();
        order.setOrganisationId(organisationId);
        order.setNumber(nextOrderNumber());
        order.setVehicleId(vehicleId);
        order.setScheduleId(scheduleId);
        order.setRequestedByDriverId(requestedByDriverId);
        order.setOrderType(orderType == null ? TmsMaintOrderType.REQUEST : orderType);
        order.setStatus(TmsMaintOrderStatus.REQUESTED);
        order.setPriority(priority == null ? TmsPriority.NORMAL : priority);
        order.setTitle(requireTitle(title));
        order.setDescription(blank(description));
        order.setImmobilizeVehicle(immobilizeVehicle);
        order.setLaborCost(nonNeg(laborCost));
        order.setOtherCost(nonNeg(otherCost));
        order.setPartsCost(BigDecimal.ZERO);
        order.setTotalCost(order.getLaborCost().add(order.getOtherCost()));
        order.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        order.setOdometerAtService(odometerAtService != null ? odometerAtService : vehicle.getOdometerKm());
        order.setVendorName(blank(vendorName));
        order.setNotes(blank(notes));

        if (immobilizeVehicle) {
            immobilize(vehicle);
            order.setVehicleWasImmobilized(true);
        }
        return orderRepository.save(order);
    }

    @Transactional
    public TmsMaintenanceOrder updateOrder(
            UUID id,
            TmsMaintOrderType orderType,
            TmsPriority priority,
            String title,
            String description,
            Boolean immobilizeVehicle,
            BigDecimal laborCost,
            BigDecimal otherCost,
            String currency,
            BigDecimal odometerAtService,
            String vendorName,
            String notes
    ) {
        TmsMaintenanceOrder order = getOrder(id);
        if (order.getStatus() == TmsMaintOrderStatus.COMPLETED
                || order.getStatus() == TmsMaintOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        if (orderType != null) order.setOrderType(orderType);
        if (priority != null) order.setPriority(priority);
        if (title != null) order.setTitle(requireTitle(title));
        if (description != null) order.setDescription(blank(description));
        if (laborCost != null) order.setLaborCost(nonNeg(laborCost));
        if (otherCost != null) order.setOtherCost(nonNeg(otherCost));
        if (currency != null) order.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        if (odometerAtService != null) order.setOdometerAtService(odometerAtService);
        if (vendorName != null) order.setVendorName(blank(vendorName));
        if (notes != null) order.setNotes(blank(notes));
        recalculateOrderCosts(order);

        if (immobilizeVehicle != null && immobilizeVehicle && !order.isVehicleWasImmobilized()) {
            immobilize(fleetService.getVehicle(order.getVehicleId()));
            order.setImmobilizeVehicle(true);
            order.setVehicleWasImmobilized(true);
        }
        return orderRepository.save(order);
    }

    @Transactional
    public TmsMaintenanceOrder advanceOrder(UUID id, TmsMaintOrderStatus target) {
        TmsMaintenanceOrder order = getOrder(id);
        if (target == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "status is required");
        }
        if (order.getStatus() == TmsMaintOrderStatus.COMPLETED
                || order.getStatus() == TmsMaintOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        if (target == TmsMaintOrderStatus.APPROVED
                && order.getStatus() != TmsMaintOrderStatus.REQUESTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only requested orders can be approved");
        }
        if (target == TmsMaintOrderStatus.IN_PROGRESS
                && order.getStatus() != TmsMaintOrderStatus.APPROVED
                && order.getStatus() != TmsMaintOrderStatus.REQUESTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot start order in current status");
        }
        if (target == TmsMaintOrderStatus.COMPLETED) {
            completeOrder(order);
            return getOrder(id);
        }
        if (target == TmsMaintOrderStatus.CANCELLED) {
            cancelOrder(order);
            return getOrder(id);
        }
        if (target == TmsMaintOrderStatus.IN_PROGRESS) {
            if (order.getStartedAt() == null) {
                order.setStartedAt(Instant.now());
            }
            if (order.isImmobilizeVehicle() && !order.isVehicleWasImmobilized()) {
                immobilize(fleetService.getVehicle(order.getVehicleId()));
                order.setVehicleWasImmobilized(true);
            }
        }
        order.setStatus(target);
        return orderRepository.save(order);
    }

    @Transactional
    public void softDeleteOrder(UUID id) {
        TmsMaintenanceOrder order = getOrder(id);
        if (OPEN.contains(order.getStatus()) && order.isVehicleWasImmobilized()) {
            maybeReturnToService(order.getVehicleId(), order.getId());
        }
        order.setDeletedAt(Instant.now());
        orderRepository.save(order);
    }

    // --- Parts ---

    @Transactional(readOnly = true)
    public List<TmsMaintenancePart> listParts(UUID orderId) {
        getOrder(orderId);
        return partRepository.findByOrderIdAndDeletedAtIsNullOrderByCreatedAtAsc(orderId);
    }

    @Transactional
    public TmsMaintenancePart addPart(
            UUID orderId, String partCode, String partName, BigDecimal quantity, BigDecimal unitCost, String notes
    ) {
        TmsMaintenanceOrder order = getOrder(orderId);
        if (order.getStatus() == TmsMaintOrderStatus.COMPLETED
                || order.getStatus() == TmsMaintOrderStatus.CANCELLED) {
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
        TmsMaintenancePart part = new TmsMaintenancePart();
        part.setOrganisationId(order.getOrganisationId());
        part.setOrderId(orderId);
        part.setPartCode(blank(partCode));
        part.setPartName(partName.trim());
        part.setQuantity(qty);
        part.setUnitCost(unit);
        part.setTotalCost(qty.multiply(unit).setScale(2, RoundingMode.HALF_UP));
        part.setNotes(blank(notes));
        TmsMaintenancePart saved = partRepository.save(part);
        recalculateOrderCosts(order);
        orderRepository.save(order);
        return saved;
    }

    @Transactional
    public void removePart(UUID partId) {
        TmsMaintenancePart part = partRepository.findByIdAndDeletedAtIsNull(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found"));
        TmsMaintenanceOrder order = getOrder(part.getOrderId());
        if (order.getStatus() == TmsMaintOrderStatus.COMPLETED
                || order.getStatus() == TmsMaintOrderStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Order is terminal");
        }
        part.setDeletedAt(Instant.now());
        partRepository.save(part);
        recalculateOrderCosts(order);
        orderRepository.save(order);
    }

    // --- helpers ---

    private void completeOrder(TmsMaintenanceOrder order) {
        order.setStatus(TmsMaintOrderStatus.COMPLETED);
        order.setCompletedAt(Instant.now());
        if (order.getStartedAt() == null) {
            order.setStartedAt(order.getCompletedAt());
        }
        recalculateOrderCosts(order);
        orderRepository.save(order);

        TmsVehicle vehicle = fleetService.getVehicle(order.getVehicleId());
        BigDecimal odo = order.getOdometerAtService() != null
                ? order.getOdometerAtService()
                : vehicle.getOdometerKm();
        if (odo.compareTo(vehicle.getOdometerKm()) > 0) {
            vehicle.setOdometerKm(odo);
        }
        vehicle.setLastServiceAt(LocalDate.now());
        vehicleRepository.save(vehicle);

        if (order.getScheduleId() != null) {
            TmsMaintenanceSchedule schedule = getSchedule(order.getScheduleId());
            schedule.setLastDoneAt(LocalDate.now());
            schedule.setLastDoneOdometerKm(odo);
            recomputeNextDue(schedule, vehicle);
            scheduleRepository.save(schedule);
            if (schedule.getNextDueAt() != null) {
                vehicle.setNextServiceAt(schedule.getNextDueAt());
                vehicleRepository.save(vehicle);
            }
        }

        if (order.isVehicleWasImmobilized()) {
            maybeReturnToService(order.getVehicleId(), order.getId());
        }
    }

    private void cancelOrder(TmsMaintenanceOrder order) {
        order.setStatus(TmsMaintOrderStatus.CANCELLED);
        orderRepository.save(order);
        if (order.isVehicleWasImmobilized()) {
            maybeReturnToService(order.getVehicleId(), order.getId());
        }
    }

    private void immobilize(TmsVehicle vehicle) {
        vehicle.setOperationalStatus(TmsVehicleOpsStatus.MAINTENANCE);
        vehicleRepository.save(vehicle);
    }

    private void maybeReturnToService(UUID vehicleId, UUID excludingOrderId) {
        long open = orderRepository.countByVehicleIdAndStatusInAndDeletedAtIsNull(
                vehicleId, List.copyOf(OPEN));
        // excludingOrderId may still be counted if not yet saved as terminal — subtract when needed
        TmsMaintenanceOrder current = orderRepository.findByIdAndDeletedAtIsNull(excludingOrderId).orElse(null);
        if (current != null && OPEN.contains(current.getStatus())) {
            // still open in DB view during cancel/complete after status change — open count includes it if not flushed
        }
        // After status saved as COMPLETED/CANCELLED, recount
        long remaining = orderRepository.countByVehicleIdAndStatusInAndDeletedAtIsNull(
                vehicleId, List.copyOf(OPEN));
        if (remaining == 0) {
            TmsVehicle vehicle = fleetService.getVehicle(vehicleId);
            if (vehicle.getOperationalStatus() == TmsVehicleOpsStatus.MAINTENANCE) {
                vehicle.setOperationalStatus(TmsVehicleOpsStatus.AVAILABLE);
                vehicleRepository.save(vehicle);
            }
        }
    }

    private void recalculateOrderCosts(TmsMaintenanceOrder order) {
        BigDecimal parts = partRepository.findByOrderIdAndDeletedAtIsNullOrderByCreatedAtAsc(order.getId())
                .stream()
                .map(TmsMaintenancePart::getTotalCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        order.setPartsCost(parts);
        order.setTotalCost(order.getLaborCost().add(order.getOtherCost()).add(parts));
    }

    private void recomputeNextDue(TmsMaintenanceSchedule s, TmsVehicle vehicle) {
        LocalDate baseDate = s.getLastDoneAt() != null ? s.getLastDoneAt() : LocalDate.now();
        BigDecimal baseOdo = s.getLastDoneOdometerKm() != null
                ? s.getLastDoneOdometerKm()
                : vehicle.getOdometerKm();
        if (s.getIntervalDays() != null && s.getIntervalDays() > 0) {
            s.setNextDueAt(baseDate.plusDays(s.getIntervalDays()));
        } else {
            s.setNextDueAt(null);
        }
        if (s.getIntervalKm() != null && s.getIntervalKm().compareTo(BigDecimal.ZERO) > 0) {
            s.setNextDueOdometerKm(baseOdo.add(s.getIntervalKm()));
        } else {
            s.setNextDueOdometerKm(null);
        }
    }

    private String nextOrderNumber() {
        long next = orderRepository.findMaxNumberSequence() + 1;
        return "MNT-" + String.format(Locale.ROOT, "%05d", next);
    }

    private TmsVehicle requireVehicle(UUID organisationId, UUID vehicleId) {
        TmsVehicle vehicle = fleetService.getVehicle(vehicleId);
        if (!organisationId.equals(vehicle.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        return vehicle;
    }

    private static UUID vehicleOrZero(UUID vehicleId) {
        return vehicleId == null ? new UUID(0L, 0L) : vehicleId;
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
