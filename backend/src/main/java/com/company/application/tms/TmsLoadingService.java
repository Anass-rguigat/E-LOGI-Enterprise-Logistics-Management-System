package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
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
public class TmsLoadingService {

    private static final EnumSet<TmsLoadingPlanStatus> ACTIVE = EnumSet.of(
            TmsLoadingPlanStatus.DRAFT,
            TmsLoadingPlanStatus.READY,
            TmsLoadingPlanStatus.IN_PROGRESS,
            TmsLoadingPlanStatus.VALIDATED,
            TmsLoadingPlanStatus.AUTHORIZED,
            TmsLoadingPlanStatus.DEPARTED
    );

    private final TmsLoadingPlanRepository planRepository;
    private final TmsLoadingPlanLineRepository lineRepository;
    private final TmsLoadingScanRepository scanRepository;
    private final TmsLoadingDiscrepancyRepository discrepancyRepository;
    private final TmsUnloadConfirmationRepository unloadRepository;
    private final TmsReturnGoodsRepository returnRepository;
    private final TmsTripService tripService;
    private final TmsShipmentService shipmentService;
    private final TmsFleetService fleetService;
    private final TmsTripEventRepository eventRepository;

    public TmsLoadingService(
            TmsLoadingPlanRepository planRepository,
            TmsLoadingPlanLineRepository lineRepository,
            TmsLoadingScanRepository scanRepository,
            TmsLoadingDiscrepancyRepository discrepancyRepository,
            TmsUnloadConfirmationRepository unloadRepository,
            TmsReturnGoodsRepository returnRepository,
            TmsTripService tripService,
            TmsShipmentService shipmentService,
            TmsFleetService fleetService,
            TmsTripEventRepository eventRepository
    ) {
        this.planRepository = planRepository;
        this.lineRepository = lineRepository;
        this.scanRepository = scanRepository;
        this.discrepancyRepository = discrepancyRepository;
        this.unloadRepository = unloadRepository;
        this.returnRepository = returnRepository;
        this.tripService = tripService;
        this.shipmentService = shipmentService;
        this.fleetService = fleetService;
        this.eventRepository = eventRepository;
    }

    @Transactional(readOnly = true)
    public List<TmsLoadingPlan> listPlans(
            UUID organisationId, UUID tripId, UUID vehicleId, TmsLoadingPlanStatus status, String q
    ) {
        requireOrg(organisationId);
        return planRepository.search(
                organisationId,
                tripId != null, tripOrZero(tripId),
                vehicleId != null, vehicleOrZero(vehicleId),
                status,
                blankToNull(q));
    }

    @Transactional(readOnly = true)
    public TmsLoadingPlan getPlan(UUID id) {
        return planRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Loading plan not found"));
    }

    @Transactional(readOnly = true)
    public List<TmsLoadingPlanLine> listLines(UUID planId) {
        getPlan(planId);
        return lineRepository.findByPlanIdAndDeletedAtIsNullOrderByLoadSequenceAsc(planId);
    }

    @Transactional(readOnly = true)
    public List<TmsLoadingScan> listScans(UUID planId) {
        getPlan(planId);
        return scanRepository.findByPlanIdOrderByScannedAtDesc(planId);
    }

    @Transactional(readOnly = true)
    public List<TmsLoadingDiscrepancy> listDiscrepancies(UUID planId) {
        getPlan(planId);
        return discrepancyRepository.findByPlanIdAndDeletedAtIsNullOrderByCreatedAtDesc(planId);
    }

    @Transactional(readOnly = true)
    public List<TmsUnloadConfirmation> listUnloads(UUID tripId) {
        return unloadRepository.findByTripIdOrderByConfirmedAtDesc(tripId);
    }

    @Transactional(readOnly = true)
    public List<TmsReturnGoods> listReturns(UUID organisationId, UUID tripId, TmsReturnGoodsStatus status) {
        requireOrg(organisationId);
        return returnRepository.search(organisationId, tripId != null, tripOrZero(tripId), status);
    }

    @Transactional
    public TmsLoadingPlan createPlanFromTrip(
            UUID organisationId,
            UUID tripId,
            TmsPriority priority,
            String zoneCode,
            String zoneName,
            UUID assignedToUserId,
            String assignedToName,
            Instant plannedStartAt,
            Instant plannedEndAt,
            String notes,
            UUID actorUserId
    ) {
        requireOrg(organisationId);
        TmsTrip trip = tripService.get(tripId);
        if (!organisationId.equals(trip.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        if (trip.getStatus() == TmsTripStatus.CANCELLED || trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Trip is terminal");
        }
        planRepository.findByTripIdAndDeletedAtIsNullAndStatusNot(tripId, TmsLoadingPlanStatus.CANCELLED)
                .ifPresent(p -> {
                    throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                            "Active loading plan already exists: " + p.getNumber());
                });

        List<TmsTripShipment> links = tripService.listTripShipments(tripId);
        if (links.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Attach shipments to the trip first");
        }

        TmsLoadingPlan plan = new TmsLoadingPlan();
        plan.setOrganisationId(organisationId);
        plan.setNumber(nextPlanNumber());
        plan.setTripId(tripId);
        plan.setVehicleId(trip.getVehicleId());
        plan.setStatus(TmsLoadingPlanStatus.DRAFT);
        plan.setPriority(priority != null ? priority : trip.getPriority());
        plan.setZoneCode(blank(zoneCode));
        plan.setZoneName(blank(zoneName));
        plan.setAssignedToUserId(assignedToUserId);
        plan.setAssignedToName(blank(assignedToName));
        plan.setPlannedStartAt(plannedStartAt != null ? plannedStartAt : trip.getPlannedLoadingAt());
        plan.setPlannedEndAt(plannedEndAt);
        plan.setNotes(blank(notes));
        snapshotVehicleCapacity(plan, trip.getVehicleId());
        plan = planRepository.save(plan);

        int seq = 1;
        for (TmsTripShipment link : links) {
            TmsShipment shipment = shipmentService.get(link.getShipmentId());
            TmsLoadingPlanLine line = newLineFromShipment(plan, shipment, seq++);
            lineRepository.save(line);
        }
        recomputePlanTotals(plan.getId());
        plan = getPlan(plan.getId());
        if (plan.isCapacityOk()) {
            plan.setStatus(TmsLoadingPlanStatus.READY);
            plan = planRepository.save(plan);
        }
        appendTripEvent(tripId, TmsTripEventType.LOADING_PLAN_CREATED,
                "Loading plan " + plan.getNumber() + " created", actorUserId);
        return plan;
    }

    @Transactional
    public TmsLoadingPlan updatePlan(
            UUID id,
            TmsPriority priority,
            String zoneCode,
            String zoneName,
            UUID assignedToUserId,
            String assignedToName,
            Instant plannedStartAt,
            Instant plannedEndAt,
            String notes
    ) {
        TmsLoadingPlan plan = getPlan(id);
        assertEditable(plan);
        if (priority != null) plan.setPriority(priority);
        if (zoneCode != null) plan.setZoneCode(blank(zoneCode));
        if (zoneName != null) plan.setZoneName(blank(zoneName));
        if (assignedToUserId != null) plan.setAssignedToUserId(assignedToUserId);
        if (assignedToName != null) plan.setAssignedToName(blank(assignedToName));
        if (plannedStartAt != null) plan.setPlannedStartAt(plannedStartAt);
        if (plannedEndAt != null) plan.setPlannedEndAt(plannedEndAt);
        if (notes != null) plan.setNotes(blank(notes));
        return planRepository.save(plan);
    }

    @Transactional
    public TmsLoadingPlanLine addLine(UUID planId, UUID shipmentId, Integer sequence, TmsPriority priority) {
        TmsLoadingPlan plan = getPlan(planId);
        assertEditable(plan);
        if (lineRepository.findByPlanIdAndShipmentIdAndDeletedAtIsNull(planId, shipmentId).isPresent()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Shipment already on plan");
        }
        // Prefer attaching to trip if not already
        boolean onTrip = tripService.listTripShipments(plan.getTripId()).stream()
                .anyMatch(l -> l.getShipmentId().equals(shipmentId));
        if (!onTrip) {
            tripService.attachShipment(plan.getTripId(), shipmentId, null);
        }
        TmsShipment shipment = shipmentService.get(shipmentId);
        int seq = sequence != null ? sequence : nextSequence(planId);
        TmsLoadingPlanLine line = newLineFromShipment(plan, shipment, seq);
        if (priority != null) line.setLoadPriority(priority);
        line = lineRepository.save(line);
        recomputePlanTotals(planId);
        return line;
    }

    @Transactional
    public TmsLoadingPlanLine updateLine(
            UUID lineId,
            Integer sequence,
            TmsPriority priority,
            TmsLoadingLineStatus lineStatus,
            Integer loadedPackages,
            Integer loadedPallets,
            BigDecimal loadedWeightKg,
            BigDecimal loadedVolumeM3,
            String notes
    ) {
        TmsLoadingPlanLine line = requireLine(lineId);
        TmsLoadingPlan plan = getPlan(line.getPlanId());
        if (plan.getStatus() == TmsLoadingPlanStatus.DEPARTED
                || plan.getStatus() == TmsLoadingPlanStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Plan is closed");
        }
        if (sequence != null) line.setLoadSequence(Math.max(1, sequence));
        if (priority != null) line.setLoadPriority(priority);
        if (lineStatus != null) {
            line.setLineStatus(lineStatus);
            if (lineStatus == TmsLoadingLineStatus.LOADED && line.getConfirmedAt() == null) {
                line.setConfirmedAt(Instant.now());
            }
        }
        if (loadedPackages != null) line.setLoadedPackages(Math.max(0, loadedPackages));
        if (loadedPallets != null) line.setLoadedPallets(Math.max(0, loadedPallets));
        if (loadedWeightKg != null) line.setLoadedWeightKg(nonNeg(loadedWeightKg));
        if (loadedVolumeM3 != null) line.setLoadedVolumeM3(nonNeg(loadedVolumeM3));
        if (notes != null) line.setNotes(blank(notes));
        syncLineStatusFromQty(line);
        line = lineRepository.save(line);
        recomputePlanTotals(plan.getId());
        return line;
    }

    @Transactional
    public void removeLine(UUID lineId) {
        TmsLoadingPlanLine line = requireLine(lineId);
        TmsLoadingPlan plan = getPlan(line.getPlanId());
        assertEditable(plan);
        line.setDeletedAt(Instant.now());
        lineRepository.save(line);
        recomputePlanTotals(plan.getId());
    }

    @Transactional
    public List<TmsLoadingPlanLine> reorderLines(UUID planId, List<UUID> lineIdsInOrder) {
        TmsLoadingPlan plan = getPlan(planId);
        assertEditable(plan);
        if (lineIdsInOrder == null || lineIdsInOrder.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "lineIds required");
        }
        int seq = 1;
        for (UUID lineId : lineIdsInOrder) {
            TmsLoadingPlanLine line = requireLine(lineId);
            if (!line.getPlanId().equals(planId)) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Line not on plan");
            }
            line.setLoadSequence(seq++);
            lineRepository.save(line);
        }
        return listLines(planId);
    }

    @Transactional
    public TmsLoadingPlan startLoading(UUID planId, UUID actorUserId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.DRAFT && plan.getStatus() != TmsLoadingPlanStatus.READY) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Plan cannot be started from " + plan.getStatus());
        }
        TmsTrip trip = tripService.get(plan.getTripId());
        if (trip.getVehicleId() == null || trip.getDriverId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Assign vehicle and driver on the trip first");
        }
        plan.setVehicleId(trip.getVehicleId());
        snapshotVehicleCapacity(plan, trip.getVehicleId());
        recomputePlanTotals(planId);
        plan = getPlan(planId);
        if (!plan.isCapacityOk()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle capacity exceeded — adjust shipments");
        }
        if (trip.getStatus() == TmsTripStatus.ASSIGNED) {
            tripService.advanceStatus(trip.getId(), TmsTripStatus.LOADING, actorUserId);
        } else if (trip.getStatus() != TmsTripStatus.LOADING) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Trip must be ASSIGNED or LOADING (current: " + trip.getStatus() + ")");
        }
        plan.setStatus(TmsLoadingPlanStatus.IN_PROGRESS);
        plan.setStartedAt(Instant.now());
        for (TmsLoadingPlanLine line : listLines(planId)) {
            if (line.getLineStatus() == TmsLoadingLineStatus.PENDING) {
                line.setLineStatus(TmsLoadingLineStatus.PREPARED);
                lineRepository.save(line);
            }
        }
        plan = planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.LOADING_STARTED,
                "Loading started for " + plan.getNumber(), actorUserId);
        return plan;
    }

    @Transactional
    public TmsLoadingScan scan(
            UUID planId, String barcode, Integer qty, UUID actorUserId
    ) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.IN_PROGRESS) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Scan only while loading is in progress");
        }
        String code = requireBarcode(barcode);
        int scannedQty = qty == null || qty < 1 ? 1 : qty;

        List<TmsLoadingPlanLine> byBarcode = lineRepository.findByPlanIdAndBarcodeIgnoreCaseAndDeletedAtIsNull(planId, code);
        if (byBarcode.isEmpty()) {
            byBarcode = lineRepository.findByPlanIdAndShipmentNumberIgnoreCaseAndDeletedAtIsNull(planId, code);
        }

        TmsLoadingScan scan = new TmsLoadingScan();
        scan.setOrganisationId(plan.getOrganisationId());
        scan.setPlanId(planId);
        scan.setBarcode(code);
        scan.setScannedQty(scannedQty);
        scan.setScannedBy(actorUserId);

        if (byBarcode.isEmpty()) {
            scan.setResult(TmsLoadingScanResult.UNKNOWN);
            scan.setNotes("No matching shipment on plan");
            scan = scanRepository.save(scan);
            appendTripEvent(plan.getTripId(), TmsTripEventType.LOADING_SCAN,
                    "Unknown barcode " + code, actorUserId);
            return scan;
        }

        TmsLoadingPlanLine line = byBarcode.get(0);
        scan.setLineId(line.getId());
        int nextLoaded = line.getLoadedPackages() + scannedQty;
        if (nextLoaded > line.getPlannedPackages() && line.getPlannedPackages() > 0) {
            scan.setResult(TmsLoadingScanResult.OVER);
            line.setLoadedPackages(nextLoaded);
            line.setLineStatus(TmsLoadingLineStatus.DISCREPANCY);
            ensureDiscrepancy(plan, line, TmsLoadingDiscrepancyType.OVER,
                    line.getPlannedPackages(), nextLoaded, "Over-scanned packages");
        } else {
            line.setLoadedPackages(nextLoaded);
            line.setLineStatus(TmsLoadingLineStatus.LOADING);
            if (line.getPlannedPackages() > 0 && nextLoaded >= line.getPlannedPackages()) {
                line.setLoadedPackages(line.getPlannedPackages());
                line.setLoadedPallets(line.getPlannedPallets());
                line.setLoadedWeightKg(line.getPlannedWeightKg());
                line.setLoadedVolumeM3(line.getPlannedVolumeM3());
                line.setLineStatus(TmsLoadingLineStatus.LOADED);
                line.setConfirmedAt(Instant.now());
                scan.setResult(TmsLoadingScanResult.OK);
            } else if (line.getPlannedPackages() == 0) {
                line.setLoadedWeightKg(line.getPlannedWeightKg());
                line.setLoadedVolumeM3(line.getPlannedVolumeM3());
                line.setLoadedPallets(line.getPlannedPallets());
                line.setLineStatus(TmsLoadingLineStatus.LOADED);
                line.setConfirmedAt(Instant.now());
                scan.setResult(TmsLoadingScanResult.OK);
            } else {
                // proportional weight/volume
                BigDecimal ratio = BigDecimal.valueOf(nextLoaded)
                        .divide(BigDecimal.valueOf(Math.max(1, line.getPlannedPackages())), 6, RoundingMode.HALF_UP);
                line.setLoadedWeightKg(line.getPlannedWeightKg().multiply(ratio).setScale(3, RoundingMode.HALF_UP));
                line.setLoadedVolumeM3(line.getPlannedVolumeM3().multiply(ratio).setScale(3, RoundingMode.HALF_UP));
                scan.setResult(TmsLoadingScanResult.OK);
            }
        }
        lineRepository.save(line);
        scan = scanRepository.save(scan);
        recomputePlanTotals(planId);
        appendTripEvent(plan.getTripId(), TmsTripEventType.LOADING_SCAN,
                "Scan " + code + " → " + scan.getResult(), actorUserId);
        return scan;
    }

    @Transactional
    public TmsLoadingPlanLine confirmLine(UUID planId, UUID lineId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.IN_PROGRESS) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Confirm only while loading");
        }
        TmsLoadingPlanLine line = requireLine(lineId);
        if (!line.getPlanId().equals(planId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Line not on plan");
        }
        line.setLoadedPackages(line.getPlannedPackages());
        line.setLoadedPallets(line.getPlannedPallets());
        line.setLoadedWeightKg(line.getPlannedWeightKg());
        line.setLoadedVolumeM3(line.getPlannedVolumeM3());
        line.setLineStatus(TmsLoadingLineStatus.LOADED);
        line.setConfirmedAt(Instant.now());
        line = lineRepository.save(line);
        recomputePlanTotals(planId);
        return line;
    }

    @Transactional
    public TmsLoadingPlan validate(UUID planId, boolean allowShortages, UUID actorUserId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.IN_PROGRESS) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Validate only from IN_PROGRESS");
        }
        List<TmsLoadingPlanLine> lines = listLines(planId);
        List<String> missing = new ArrayList<>();
        for (TmsLoadingPlanLine line : lines) {
            if (line.getLineStatus() == TmsLoadingLineStatus.LOADED) continue;
            boolean shortQty = line.getLoadedPackages() < line.getPlannedPackages();
            if (line.getLoadedPackages() == 0) {
                line.setLineStatus(TmsLoadingLineStatus.MISSING);
                lineRepository.save(line);
                ensureDiscrepancy(plan, line, TmsLoadingDiscrepancyType.MISSING,
                        line.getPlannedPackages(), 0, "Missing goods — nothing loaded");
                missing.add(line.getShipmentNumber());
            } else if (shortQty) {
                line.setLineStatus(TmsLoadingLineStatus.DISCREPANCY);
                lineRepository.save(line);
                ensureDiscrepancy(plan, line, TmsLoadingDiscrepancyType.SHORT,
                        line.getPlannedPackages(), line.getLoadedPackages(), "Loaded less than planned");
                missing.add(line.getShipmentNumber());
            }
        }
        recomputePlanTotals(planId);
        plan = getPlan(planId);
        if (!plan.isCapacityOk()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Loaded cargo exceeds vehicle capacity");
        }
        long openDisc = discrepancyRepository.countByPlanIdAndStatusAndDeletedAtIsNull(
                planId, TmsLoadingDiscrepancyStatus.OPEN);
        if (!missing.isEmpty() && !allowShortages) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Missing/short goods on: " + String.join(", ", missing)
                            + ". Resolve discrepancies or validate with allowShortages=true");
        }
        if (openDisc > 0 && !allowShortages) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    openDisc + " open discrepancy(ies) — resolve or waive first");
        }
        plan.setStatus(TmsLoadingPlanStatus.VALIDATED);
        plan.setValidatedAt(Instant.now());
        plan.setValidatedBy(actorUserId);
        plan = planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.LOADING_VALIDATED,
                "Loading validated for " + plan.getNumber(), actorUserId);
        return plan;
    }

    @Transactional
    public TmsLoadingPlan authorize(UUID planId, UUID actorUserId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.VALIDATED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Authorize only after validation");
        }
        if (!plan.isCapacityOk()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Capacity check failed");
        }
        plan.setStatus(TmsLoadingPlanStatus.AUTHORIZED);
        plan.setAuthorizedAt(Instant.now());
        plan.setAuthorizedBy(actorUserId);
        plan = planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.DISPATCH_AUTHORIZED,
                "Dispatch authorized for " + plan.getNumber(), actorUserId);
        return plan;
    }

    @Transactional
    public TmsLoadingPlan depart(UUID planId, UUID actorUserId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.AUTHORIZED
                && plan.getStatus() != TmsLoadingPlanStatus.VALIDATED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Depart only after validation/authorization");
        }
        TmsTrip trip = tripService.get(plan.getTripId());
        if (trip.getStatus() == TmsTripStatus.LOADING) {
            tripService.advanceStatus(trip.getId(), TmsTripStatus.DISPATCHED, actorUserId);
        } else if (trip.getStatus() != TmsTripStatus.DISPATCHED && trip.getStatus() != TmsTripStatus.IN_TRANSIT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Trip not ready to depart (status: " + trip.getStatus() + ")");
        }
        plan.setStatus(TmsLoadingPlanStatus.DEPARTED);
        plan.setDepartedAt(Instant.now());
        if (plan.getAuthorizedAt() == null) {
            plan.setAuthorizedAt(plan.getDepartedAt());
            plan.setAuthorizedBy(actorUserId);
        }
        plan = planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.DEPARTED,
                "Departure confirmed for " + plan.getNumber(), actorUserId);
        return plan;
    }

    @Transactional
    public TmsLoadingPlan confirmArrival(UUID planId, UUID actorUserId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() != TmsLoadingPlanStatus.DEPARTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Arrival only after departure");
        }
        TmsTrip trip = tripService.get(plan.getTripId());
        if (trip.getStatus() == TmsTripStatus.DISPATCHED) {
            tripService.advanceStatus(trip.getId(), TmsTripStatus.IN_TRANSIT, actorUserId);
            trip = tripService.get(trip.getId());
        }
        if (trip.getStatus() == TmsTripStatus.IN_TRANSIT) {
            tripService.advanceStatus(trip.getId(), TmsTripStatus.ARRIVED, actorUserId);
        } else if (trip.getStatus() != TmsTripStatus.ARRIVED && trip.getStatus() != TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Unexpected trip status for arrival: " + trip.getStatus());
        }
        plan.setArrivedAt(Instant.now());
        plan = planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.ARRIVAL_CONFIRMED,
                "Arrival confirmed for " + plan.getNumber(), actorUserId);
        return plan;
    }

    @Transactional
    public TmsUnloadConfirmation confirmUnload(
            UUID planId,
            UUID shipmentId,
            Integer unloadedPackages,
            Integer unloadedPallets,
            String notes,
            UUID actorUserId
    ) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getArrivedAt() == null && plan.getStatus() != TmsLoadingPlanStatus.DEPARTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Confirm arrival before unload");
        }
        if (plan.getArrivedAt() == null) {
            confirmArrival(planId, actorUserId);
            plan = getPlan(planId);
        }
        TmsUnloadConfirmation u = new TmsUnloadConfirmation();
        u.setOrganisationId(plan.getOrganisationId());
        u.setTripId(plan.getTripId());
        u.setPlanId(planId);
        u.setShipmentId(shipmentId);
        u.setUnloadedPackages(unloadedPackages == null ? 0 : Math.max(0, unloadedPackages));
        u.setUnloadedPallets(unloadedPallets == null ? 0 : Math.max(0, unloadedPallets));
        u.setConfirmedBy(actorUserId);
        u.setNotes(blank(notes));
        u = unloadRepository.save(u);
        plan.setUnloadedAt(Instant.now());
        planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.UNLOADED,
                "Unload confirmed" + (shipmentId != null ? " for shipment" : " (full)"), actorUserId);
        return u;
    }

    @Transactional
    public TmsLoadingDiscrepancy createDiscrepancy(
            UUID planId,
            UUID lineId,
            TmsLoadingDiscrepancyType type,
            Integer expectedQty,
            Integer actualQty,
            String description
    ) {
        TmsLoadingPlan plan = getPlan(planId);
        TmsLoadingPlanLine line = lineId == null ? null : requireLine(lineId);
        if (line != null && !line.getPlanId().equals(planId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Line not on plan");
        }
        if (line != null) {
            line.setLineStatus(TmsLoadingLineStatus.DISCREPANCY);
            lineRepository.save(line);
        }
        TmsLoadingDiscrepancy d = new TmsLoadingDiscrepancy();
        d.setOrganisationId(plan.getOrganisationId());
        d.setPlanId(planId);
        d.setLineId(lineId);
        d.setDiscrepancyType(type == null ? TmsLoadingDiscrepancyType.SHORT : type);
        d.setExpectedQty(expectedQty == null ? 0 : expectedQty);
        d.setActualQty(actualQty == null ? 0 : actualQty);
        d.setDescription(blank(description));
        return discrepancyRepository.save(d);
    }

    @Transactional
    public TmsLoadingDiscrepancy resolveDiscrepancy(
            UUID id, TmsLoadingDiscrepancyStatus status, String resolutionNotes, UUID actorUserId
    ) {
        TmsLoadingDiscrepancy d = discrepancyRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Discrepancy not found"));
        if (status != TmsLoadingDiscrepancyStatus.RESOLVED && status != TmsLoadingDiscrepancyStatus.WAIVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Use RESOLVED or WAIVED");
        }
        d.setStatus(status);
        d.setResolutionNotes(blank(resolutionNotes));
        d.setResolvedAt(Instant.now());
        d.setResolvedBy(actorUserId);
        return discrepancyRepository.save(d);
    }

    @Transactional
    public TmsReturnGoods reportReturn(
            UUID organisationId,
            UUID tripId,
            UUID planId,
            UUID shipmentId,
            String reason,
            Integer quantity,
            String notes,
            UUID actorUserId
    ) {
        requireOrg(organisationId);
        TmsReturnGoods r = new TmsReturnGoods();
        r.setOrganisationId(organisationId);
        r.setNumber(nextReturnNumber());
        r.setTripId(tripId);
        r.setPlanId(planId);
        r.setShipmentId(shipmentId);
        r.setReason(blank(reason));
        r.setQuantity(quantity == null || quantity < 1 ? 1 : quantity);
        r.setNotes(blank(notes));
        r.setReportedBy(actorUserId);
        r.setStatus(TmsReturnGoodsStatus.REPORTED);
        r = returnRepository.save(r);
        if (tripId != null) {
            appendTripEvent(tripId, TmsTripEventType.RETURN_REPORTED,
                    "Return " + r.getNumber() + " reported", actorUserId);
        }
        return r;
    }

    @Transactional
    public TmsReturnGoods advanceReturn(UUID id, TmsReturnGoodsStatus target) {
        TmsReturnGoods r = returnRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Return not found"));
        if (target == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "status required");
        }
        switch (r.getStatus()) {
            case REPORTED -> {
                if (target != TmsReturnGoodsStatus.IN_TRANSIT && target != TmsReturnGoodsStatus.RECEIVED
                        && target != TmsReturnGoodsStatus.CLOSED) {
                    throw badTransition(r.getStatus(), target);
                }
            }
            case IN_TRANSIT -> {
                if (target != TmsReturnGoodsStatus.RECEIVED && target != TmsReturnGoodsStatus.CLOSED) {
                    throw badTransition(r.getStatus(), target);
                }
            }
            case RECEIVED -> {
                if (target != TmsReturnGoodsStatus.CLOSED) {
                    throw badTransition(r.getStatus(), target);
                }
            }
            case CLOSED -> throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Return already closed");
        }
        r.setStatus(target);
        if (target == TmsReturnGoodsStatus.RECEIVED && r.getReceivedAt() == null) {
            r.setReceivedAt(Instant.now());
        }
        if (target == TmsReturnGoodsStatus.CLOSED) {
            if (r.getReceivedAt() == null) r.setReceivedAt(Instant.now());
            r.setClosedAt(Instant.now());
        }
        return returnRepository.save(r);
    }

    @Transactional
    public void cancelPlan(UUID planId, UUID actorUserId) {
        TmsLoadingPlan plan = getPlan(planId);
        if (plan.getStatus() == TmsLoadingPlanStatus.DEPARTED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot cancel after departure");
        }
        plan.setStatus(TmsLoadingPlanStatus.CANCELLED);
        plan.setDeletedAt(Instant.now());
        planRepository.save(plan);
        appendTripEvent(plan.getTripId(), TmsTripEventType.NOTE,
                "Loading plan " + plan.getNumber() + " cancelled", actorUserId);
    }

    // --- helpers ---

    private TmsLoadingPlanLine newLineFromShipment(TmsLoadingPlan plan, TmsShipment shipment, int seq) {
        TmsLoadingPlanLine line = new TmsLoadingPlanLine();
        line.setOrganisationId(plan.getOrganisationId());
        line.setPlanId(plan.getId());
        line.setShipmentId(shipment.getId());
        line.setShipmentNumber(shipment.getNumber());
        line.setBarcode(shipment.getNumber());
        line.setLoadSequence(seq);
        line.setLoadPriority(plan.getPriority());
        line.setLineStatus(TmsLoadingLineStatus.PENDING);
        line.setPlannedPackages(Math.max(0, shipment.getPackageCount()));
        line.setPlannedPallets(Math.max(0, shipment.getPalletCount()));
        line.setPlannedWeightKg(nz(shipment.getWeightKg()));
        line.setPlannedVolumeM3(nz(shipment.getVolumeM3()));
        return line;
    }

    private void snapshotVehicleCapacity(TmsLoadingPlan plan, UUID vehicleId) {
        if (vehicleId == null) {
            plan.setVehicleMaxWeightKg(null);
            plan.setVehicleMaxVolumeM3(null);
            plan.setVehicleMaxPallets(null);
            return;
        }
        TmsVehicle v = fleetService.getVehicle(vehicleId);
        plan.setVehicleMaxWeightKg(v.getMaxWeightKg());
        plan.setVehicleMaxVolumeM3(v.getMaxVolumeM3());
        plan.setVehicleMaxPallets(v.getMaxPallets());
    }

    private void recomputePlanTotals(UUID planId) {
        TmsLoadingPlan plan = getPlan(planId);
        List<TmsLoadingPlanLine> lines = listLines(planId);
        BigDecimal pW = BigDecimal.ZERO;
        BigDecimal pV = BigDecimal.ZERO;
        int pPkg = 0;
        int pPal = 0;
        BigDecimal lW = BigDecimal.ZERO;
        BigDecimal lV = BigDecimal.ZERO;
        int lPkg = 0;
        int lPal = 0;
        for (TmsLoadingPlanLine line : lines) {
            pW = pW.add(nz(line.getPlannedWeightKg()));
            pV = pV.add(nz(line.getPlannedVolumeM3()));
            pPkg += line.getPlannedPackages();
            pPal += line.getPlannedPallets();
            lW = lW.add(nz(line.getLoadedWeightKg()));
            lV = lV.add(nz(line.getLoadedVolumeM3()));
            lPkg += line.getLoadedPackages();
            lPal += line.getLoadedPallets();
        }
        plan.setPlannedWeightKg(pW);
        plan.setPlannedVolumeM3(pV);
        plan.setPlannedPackages(pPkg);
        plan.setPlannedPallets(pPal);
        plan.setLoadedWeightKg(lW);
        plan.setLoadedVolumeM3(lV);
        plan.setLoadedPackages(lPkg);
        plan.setLoadedPallets(lPal);
        plan.setCapacityOk(checkCapacity(plan, pW, pV, pPal));
        planRepository.save(plan);
    }

    private boolean checkCapacity(TmsLoadingPlan plan, BigDecimal weight, BigDecimal volume, int pallets) {
        if (plan.getVehicleMaxWeightKg() != null
                && plan.getVehicleMaxWeightKg().compareTo(BigDecimal.ZERO) > 0
                && weight.compareTo(plan.getVehicleMaxWeightKg()) > 0) {
            return false;
        }
        if (plan.getVehicleMaxVolumeM3() != null
                && plan.getVehicleMaxVolumeM3().compareTo(BigDecimal.ZERO) > 0
                && volume.compareTo(plan.getVehicleMaxVolumeM3()) > 0) {
            return false;
        }
        if (plan.getVehicleMaxPallets() != null
                && plan.getVehicleMaxPallets() > 0
                && pallets > plan.getVehicleMaxPallets()) {
            return false;
        }
        return true;
    }

    private void ensureDiscrepancy(
            TmsLoadingPlan plan,
            TmsLoadingPlanLine line,
            TmsLoadingDiscrepancyType type,
            int expected,
            int actual,
            String description
    ) {
        boolean exists = discrepancyRepository.findByPlanIdAndDeletedAtIsNullOrderByCreatedAtDesc(plan.getId())
                .stream()
                .anyMatch(d -> d.getStatus() == TmsLoadingDiscrepancyStatus.OPEN
                        && line.getId().equals(d.getLineId())
                        && d.getDiscrepancyType() == type);
        if (exists) return;
        TmsLoadingDiscrepancy d = new TmsLoadingDiscrepancy();
        d.setOrganisationId(plan.getOrganisationId());
        d.setPlanId(plan.getId());
        d.setLineId(line.getId());
        d.setDiscrepancyType(type);
        d.setExpectedQty(expected);
        d.setActualQty(actual);
        d.setDescription(description);
        discrepancyRepository.save(d);
    }

    private void syncLineStatusFromQty(TmsLoadingPlanLine line) {
        if (line.getLineStatus() == TmsLoadingLineStatus.MISSING
                || line.getLineStatus() == TmsLoadingLineStatus.DISCREPANCY) {
            return;
        }
        if (line.getLoadedPackages() <= 0) {
            if (line.getLineStatus() != TmsLoadingLineStatus.PREPARED
                    && line.getLineStatus() != TmsLoadingLineStatus.PENDING) {
                line.setLineStatus(TmsLoadingLineStatus.PREPARED);
            }
            return;
        }
        if (line.getPlannedPackages() > 0 && line.getLoadedPackages() >= line.getPlannedPackages()) {
            line.setLineStatus(TmsLoadingLineStatus.LOADED);
            if (line.getConfirmedAt() == null) line.setConfirmedAt(Instant.now());
        } else {
            line.setLineStatus(TmsLoadingLineStatus.LOADING);
        }
    }

    private int nextSequence(UUID planId) {
        return listLines(planId).stream()
                .map(TmsLoadingPlanLine::getLoadSequence)
                .max(Comparator.naturalOrder())
                .orElse(0) + 1;
    }

    private String nextPlanNumber() {
        long next = planRepository.findMaxNumberSequence() + 1;
        return "LDG-" + String.format(Locale.ROOT, "%05d", next);
    }

    private String nextReturnNumber() {
        long next = returnRepository.findMaxNumberSequence() + 1;
        return "RTN-" + String.format(Locale.ROOT, "%05d", next);
    }

    private TmsLoadingPlanLine requireLine(UUID lineId) {
        return lineRepository.findByIdAndDeletedAtIsNull(lineId)
                .orElseThrow(() -> new ResourceNotFoundException("Loading line not found"));
    }

    private void assertEditable(TmsLoadingPlan plan) {
        if (plan.getStatus() != TmsLoadingPlanStatus.DRAFT && plan.getStatus() != TmsLoadingPlanStatus.READY) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Plan not editable in status " + plan.getStatus());
        }
    }

    private void appendTripEvent(UUID tripId, String type, String message, UUID actorUserId) {
        TmsTripEvent event = new TmsTripEvent();
        event.setTripId(tripId);
        event.setEventType(type);
        event.setMessage(message == null ? "" : message);
        event.setActorUserId(actorUserId);
        event.setMetadataJson("{}");
        eventRepository.save(event);
    }

    private static ApplicationException badTransition(TmsReturnGoodsStatus from, TmsReturnGoodsStatus to) {
        return new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot transition from " + from + " to " + to);
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String requireBarcode(String barcode) {
        if (barcode == null || barcode.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "barcode is required");
        }
        return barcode.trim();
    }

    private static String blank(String v) {
        return v == null ? "" : v.trim();
    }

    private static String blankToNull(String v) {
        if (v == null || v.isBlank()) return null;
        return v.trim();
    }

    private static UUID tripOrZero(UUID id) {
        return id == null ? new UUID(0L, 0L) : id;
    }

    private static UUID vehicleOrZero(UUID id) {
        return id == null ? new UUID(0L, 0L) : id;
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    private static BigDecimal nonNeg(BigDecimal v) {
        if (v == null) return BigDecimal.ZERO;
        if (v.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Value must be >= 0");
        }
        return v;
    }

    @SuppressWarnings("unused")
    private static EnumSet<TmsLoadingPlanStatus> activeStatuses() {
        return ACTIVE;
    }
}
