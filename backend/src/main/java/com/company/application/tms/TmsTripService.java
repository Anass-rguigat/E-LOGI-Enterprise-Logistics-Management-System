package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import jakarta.persistence.EntityManager;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;

@Service
public class TmsTripService {

    private static final Map<TmsTripStatus, Set<TmsTripStatus>> TRANSITIONS = Map.of(
            TmsTripStatus.PLANNED, EnumSet.of(TmsTripStatus.CANCELLED),
            TmsTripStatus.ASSIGNED, EnumSet.of(TmsTripStatus.LOADING, TmsTripStatus.CANCELLED),
            TmsTripStatus.LOADING, EnumSet.of(TmsTripStatus.DISPATCHED, TmsTripStatus.CANCELLED),
            TmsTripStatus.DISPATCHED, EnumSet.of(TmsTripStatus.IN_TRANSIT, TmsTripStatus.CANCELLED),
            TmsTripStatus.IN_TRANSIT, EnumSet.of(TmsTripStatus.ARRIVED, TmsTripStatus.CANCELLED),
            TmsTripStatus.ARRIVED, EnumSet.of(TmsTripStatus.COMPLETED, TmsTripStatus.CANCELLED)
    );

    private final TmsTripRepository tripRepository;
    private final TmsTripStopRepository stopRepository;
    private final TmsTripShipmentRepository tripShipmentRepository;
    private final TmsShipmentRepository shipmentRepository;
    private final TmsTripEventRepository eventRepository;
    private final TmsTransportRequestRepository requestRepository;
    private final TmsIncidentRepository incidentRepository;
    private final TmsFleetService fleetService;
    private final TmsShipmentService shipmentService;
    private final TmsRequestService requestService;
    private final TmsGeoService geoService;
    private final TmsRoutingService routingService;
    private final EntityManager entityManager;

    public TmsTripService(
            TmsTripRepository tripRepository,
            TmsTripStopRepository stopRepository,
            TmsTripShipmentRepository tripShipmentRepository,
            TmsShipmentRepository shipmentRepository,
            TmsTripEventRepository eventRepository,
            TmsTransportRequestRepository requestRepository,
            TmsIncidentRepository incidentRepository,
            TmsFleetService fleetService,
            TmsShipmentService shipmentService,
            TmsRequestService requestService,
            TmsGeoService geoService,
            TmsRoutingService routingService,
            EntityManager entityManager
    ) {
        this.tripRepository = tripRepository;
        this.stopRepository = stopRepository;
        this.tripShipmentRepository = tripShipmentRepository;
        this.shipmentRepository = shipmentRepository;
        this.eventRepository = eventRepository;
        this.requestRepository = requestRepository;
        this.incidentRepository = incidentRepository;
        this.fleetService = fleetService;
        this.shipmentService = shipmentService;
        this.requestService = requestService;
        this.geoService = geoService;
        this.routingService = routingService;
        this.entityManager = entityManager;
    }

    public record TmsDashboard(
            UUID organisationId,
            long draftRequests,
            long submittedRequests,
            long approvedRequests,
            long inProgressRequests,
            long readyShipments,
            long assignedShipments,
            long inTransitShipments,
            long plannedTrips,
            long activeTrips,
            long openIncidents
    ) {
    }

    public record StopInput(
            UUID locationId,
            TmsStopType stopType,
            Instant plannedArrival,
            Instant plannedDeparture,
            String notes
    ) {
    }

    public record CreateTripCommand(
            UUID organisationId,
            String title,
            String notes,
            TmsPriority priority,
            TmsServiceType serviceType,
            String externalReference,
            UUID modeId,
            UUID originLocationId,
            UUID destLocationId,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            Instant plannedLoadingAt,
            Instant plannedUnloadAt,
            List<StopInput> stops
    ) {
    }

    public record UpdateTripCommand(
            String title,
            String notes,
            TmsPriority priority,
            TmsServiceType serviceType,
            String externalReference,
            UUID modeId,
            UUID originLocationId,
            UUID destLocationId,
            Instant plannedLoadingAt,
            Instant plannedUnloadAt,
            BigDecimal odometerStartKm,
            BigDecimal odometerEndKm,
            BigDecimal actualDistanceKm,
            List<StopInput> stops
    ) {
    }

    @Transactional(readOnly = true)
    public List<TmsTrip> search(UUID organisationId, String q, TmsTripStatus status) {
        requireOrg(organisationId);
        return tripRepository.search(organisationId, normalizeQ(q), status);
    }

    @Transactional(readOnly = true)
    public TmsTrip get(UUID id) {
        return tripRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Trip not found"));
    }

    @Transactional(readOnly = true)
    public List<TmsTripStop> listStops(UUID tripId) {
        get(tripId);
        return stopRepository.findByTripIdOrderBySeqNoAsc(tripId);
    }

    @Transactional(readOnly = true)
    public List<TmsTripShipment> listTripShipments(UUID tripId) {
        get(tripId);
        return tripShipmentRepository.findByTripId(tripId);
    }

    @Transactional(readOnly = true)
    public List<TmsTripEvent> timeline(UUID tripId) {
        get(tripId);
        return eventRepository.findByTripIdOrderByCreatedAtAsc(tripId);
    }

    @Transactional(readOnly = true)
    public List<TmsTrip> plan(UUID organisationId, Instant from, Instant to) {
        requireOrg(organisationId);
        if (from == null || to == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to are required");
        }
        if (!to.isAfter(from)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "to must be after from");
        }
        return tripRepository.findPlan(organisationId, from, to);
    }

    @Transactional(readOnly = true)
    public List<TmsTrip> unscheduled(UUID organisationId) {
        requireOrg(organisationId);
        return tripRepository.findUnscheduled(organisationId);
    }

    public record PlanBoard(List<TmsTrip> scheduled, List<TmsTrip> unscheduled) {
    }

    @Transactional(readOnly = true)
    public PlanBoard planBoard(UUID organisationId, Instant from, Instant to) {
        return new PlanBoard(plan(organisationId, from, to), unscheduled(organisationId));
    }

    @Transactional(readOnly = true)
    public List<TmsHistoryRow> searchHistory(
            UUID organisationId,
            Instant from,
            Instant to,
            String eventType,
            String q,
            int limit
    ) {
        Instant fromTs = from == null ? Instant.EPOCH : from;
        Instant toTs = to == null ? Instant.parse("3000-01-01T00:00:00Z") : to;
        return eventRepository.searchHistory(
                organisationId,
                fromTs,
                toTs,
                eventType == null ? "" : eventType.trim(),
                q == null ? "" : q.trim(),
                PageRequest.of(0, Math.max(1, Math.min(limit, 500)))
        );
    }

    @Transactional(readOnly = true)
    public TmsDashboard dashboard(UUID organisationId) {
        requireOrg(organisationId);
        return new TmsDashboard(
                organisationId,
                requestRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsRequestStatus.DRAFT),
                requestRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsRequestStatus.SUBMITTED),
                requestRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsRequestStatus.APPROVED),
                requestRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsRequestStatus.IN_PROGRESS),
                shipmentRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsShipmentStatus.READY),
                shipmentRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsShipmentStatus.ASSIGNED),
                shipmentRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsShipmentStatus.IN_TRANSIT),
                tripRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsTripStatus.PLANNED),
                tripRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsTripStatus.IN_TRANSIT)
                        + tripRepository.countByOrganisationIdAndStatusAndDeletedAtIsNull(
                        organisationId, TmsTripStatus.DISPATCHED),
                incidentRepository.countByOrganisationIdAndStatus(organisationId, TmsIncidentStatus.OPEN)
                        + incidentRepository.countByOrganisationIdAndStatus(
                        organisationId, TmsIncidentStatus.ESCALATED)
        );
    }

    @Transactional
    public TmsTrip create(CreateTripCommand cmd, UUID actorUserId) {
        requireOrg(cmd.organisationId());
        if (cmd.modeId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "modeId is required");
        }
        if (cmd.originLocationId() == null || cmd.destLocationId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "origin and destination are required");
        }
        if (cmd.originLocationId().equals(cmd.destLocationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "origin and destination must differ");
        }
        TmsTransportMode mode = fleetService.getMode(cmd.modeId());
        TmsLocation origin = fleetService.getLocation(cmd.originLocationId());
        TmsLocation dest = fleetService.getLocation(cmd.destLocationId());

        String title = cmd.title() == null || cmd.title().isBlank()
                ? origin.getCode() + " → " + dest.getCode()
                : cmd.title().trim();

        TmsTrip trip = new TmsTrip();
        trip.setOrganisationId(cmd.organisationId());
        trip.setNumber(nextTripNumber());
        trip.setStatus(TmsTripStatus.PLANNED);
        trip.setTitle(title);
        trip.setNotes(blankToEmpty(cmd.notes()));
        trip.setPriority(cmd.priority() == null ? TmsPriority.NORMAL : cmd.priority());
        trip.setServiceType(cmd.serviceType() == null ? TmsServiceType.STANDARD : cmd.serviceType());
        trip.setExternalReference(resolveExternalReference(cmd.externalReference(), trip.getNumber()));
        trip.setModeId(cmd.modeId());
        trip.setOriginLocationId(cmd.originLocationId());
        trip.setDestLocationId(cmd.destLocationId());
        trip.setScheduledDeparture(cmd.scheduledDeparture());
        trip.setScheduledArrival(cmd.scheduledArrival());
        trip.setPlannedLoadingAt(cmd.plannedLoadingAt());
        trip.setPlannedUnloadAt(cmd.plannedUnloadAt());
        trip.setCreatedByUserId(actorUserId);
        applyDefaultWindows(trip, mode);
        TmsTrip saved = tripRepository.save(trip);

        List<StopInput> stops = buildStops(cmd.stops(), cmd.originLocationId(), cmd.destLocationId());
        int seq = 1;
        for (StopInput stop : stops) {
            saveStop(saved.getId(), seq++, stop);
        }
        recalculateRoute(saved.getId());
        appendEvent(saved.getId(), TmsTripEventType.CREATED, "Trip created", actorUserId,
                Map.of("number", saved.getNumber()));
        if (cmd.scheduledDeparture() != null || cmd.scheduledArrival() != null) {
            appendEvent(saved.getId(), TmsTripEventType.SCHEDULED, "Trip scheduled", actorUserId, Map.of());
        }
        return tripRepository.findById(saved.getId()).orElse(saved);
    }

    @Transactional
    public TmsTrip update(UUID id, UpdateTripCommand cmd, UUID actorUserId) {
        TmsTrip trip = get(id);
        if (trip.getStatus() == TmsTripStatus.CANCELLED || trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Trip is terminal");
        }
        boolean editableCore = trip.getStatus() == TmsTripStatus.PLANNED
                || trip.getStatus() == TmsTripStatus.ASSIGNED;
        if (editableCore) {
            if (cmd.title() != null && !cmd.title().isBlank()) {
                trip.setTitle(cmd.title().trim());
            }
            if (cmd.notes() != null) {
                trip.setNotes(blankToEmpty(cmd.notes()));
            }
            if (cmd.priority() != null) {
                trip.setPriority(cmd.priority());
            }
            if (cmd.serviceType() != null) {
                trip.setServiceType(cmd.serviceType());
            }
            if (cmd.externalReference() != null) {
                // Keep existing auto reference when blank; never clear once assigned.
                if (!cmd.externalReference().isBlank()) {
                    trip.setExternalReference(cmd.externalReference().trim());
                } else if (trip.getExternalReference() == null || trip.getExternalReference().isBlank()) {
                    trip.setExternalReference(resolveExternalReference(null, trip.getNumber()));
                }
            }
            if (cmd.modeId() != null) {
                fleetService.getMode(cmd.modeId());
                trip.setModeId(cmd.modeId());
            }
            UUID newOrigin = cmd.originLocationId() != null ? cmd.originLocationId() : trip.getOriginLocationId();
            UUID newDest = cmd.destLocationId() != null ? cmd.destLocationId() : trip.getDestLocationId();
            if (newOrigin == null || newDest == null) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "origin and destination are required");
            }
            if (newOrigin.equals(newDest)) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "origin and destination must differ");
            }
            boolean routeChanged = !newOrigin.equals(trip.getOriginLocationId())
                    || !newDest.equals(trip.getDestLocationId());
            fleetService.getLocation(newOrigin);
            fleetService.getLocation(newDest);
            trip.setOriginLocationId(newOrigin);
            trip.setDestLocationId(newDest);
            if (cmd.stops() != null) {
                replaceStops(trip.getId(), newOrigin, newDest, cmd.stops());
            } else if (routeChanged) {
                rebuildEndpointStops(trip.getId(), newOrigin, newDest);
            }
        }
        if (cmd.plannedLoadingAt() != null || cmd.plannedUnloadAt() != null) {
            if (cmd.plannedLoadingAt() != null) {
                trip.setPlannedLoadingAt(cmd.plannedLoadingAt());
            }
            if (cmd.plannedUnloadAt() != null) {
                trip.setPlannedUnloadAt(cmd.plannedUnloadAt());
            }
        }
        if (cmd.odometerStartKm() != null) {
            trip.setOdometerStartKm(nonNegative(cmd.odometerStartKm(), "odometerStartKm"));
        }
        if (cmd.odometerEndKm() != null) {
            trip.setOdometerEndKm(nonNegative(cmd.odometerEndKm(), "odometerEndKm"));
        }
        if (cmd.actualDistanceKm() != null) {
            trip.setActualDistanceKm(nonNegative(cmd.actualDistanceKm(), "actualDistanceKm"));
        } else if (trip.getOdometerStartKm() != null && trip.getOdometerEndKm() != null
                && trip.getOdometerEndKm().compareTo(trip.getOdometerStartKm()) >= 0) {
            trip.setActualDistanceKm(
                    trip.getOdometerEndKm().subtract(trip.getOdometerStartKm()).setScale(3, RoundingMode.HALF_UP));
        }
        tripRepository.save(trip);
        recalculateRoute(trip.getId());
        appendEvent(id, TmsTripEventType.NOTE, "Trip details updated", actorUserId, Map.of());
        return get(id);
    }

    @Transactional
    public TmsTrip schedule(
            UUID id,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            UUID actorUserId
    ) {
        TmsTrip trip = get(id);
        if (trip.getStatus() == TmsTripStatus.CANCELLED || trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Trip is terminal");
        }
        trip.setScheduledDeparture(scheduledDeparture);
        trip.setScheduledArrival(scheduledArrival);
        applyDefaultWindows(trip, fleetService.getMode(trip.getModeId()));
        TmsTrip saved = tripRepository.save(trip);
        appendEvent(id, TmsTripEventType.SCHEDULED, "Trip scheduled", actorUserId, Map.of());
        return saved;
    }

    @Transactional
    public TmsTrip assignVehicleAndDriver(UUID id, UUID vehicleId, UUID driverId, UUID actorUserId) {
        TmsTrip trip = get(id);
        if (trip.getStatus() != TmsTripStatus.PLANNED && trip.getStatus() != TmsTripStatus.ASSIGNED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Trip cannot be assigned in current status");
        }
        if (vehicleId == null || driverId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "vehicleId and driverId are required");
        }
        TmsVehicle vehicle = fleetService.getVehicle(vehicleId);
        TmsDriver driver = fleetService.getDriver(driverId);
        if (!trip.getOrganisationId().equals(vehicle.getOrganisationId())
                || !trip.getOrganisationId().equals(driver.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        fleetService.assertAssignable(vehicle);
        fleetService.assertAssignable(driver);
        trip.setVehicleId(vehicleId);
        trip.setDriverId(driverId);
        trip.setModeId(vehicle.getModeId());
        if (trip.getStatus() == TmsTripStatus.PLANNED) {
            transition(trip, TmsTripStatus.ASSIGNED);
        }
        TmsTrip saved = tripRepository.save(trip);
        recomputeCargoTotals(id);
        appendEvent(id, TmsTripEventType.ASSIGNED, "Vehicle and driver assigned", actorUserId, Map.of(
                "vehicleId", vehicleId.toString(),
                "driverId", driverId.toString()
        ));
        return get(saved.getId());
    }

    @Transactional
    public TmsTrip attachShipment(UUID tripId, UUID shipmentId, UUID actorUserId) {
        TmsTrip trip = get(tripId);
        if (trip.getStatus() == TmsTripStatus.CANCELLED || trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Trip is terminal");
        }
        TmsShipment shipment = shipmentService.get(shipmentId);
        if (!trip.getOrganisationId().equals(shipment.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        if (tripShipmentRepository.existsByShipmentId(shipmentId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Shipment already assigned to a trip");
        }
        if (shipment.getStatus() != TmsShipmentStatus.READY
                && shipment.getStatus() != TmsShipmentStatus.GROUPED
                && shipment.getStatus() != TmsShipmentStatus.ASSIGNED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Shipment is not attachable");
        }
        if (trip.getVehicleId() != null) {
            assertCapacity(trip.getVehicleId(), tripId, shipment);
        }
        TmsTripShipment link = new TmsTripShipment();
        link.setTripId(tripId);
        link.setShipmentId(shipmentId);
        tripShipmentRepository.save(link);
        shipment.setStatus(TmsShipmentStatus.ASSIGNED);
        shipmentRepository.save(shipment);
        requestService.syncProgressFromShipments(shipment.getRequestId());
        recomputeCargoTotals(tripId);
        appendEvent(tripId, TmsTripEventType.SHIPMENT_ADDED, "Shipment " + shipment.getNumber() + " attached",
                actorUserId, Map.of("shipmentId", shipmentId.toString()));
        return get(tripId);
    }

    @Transactional
    public void detachShipment(UUID tripId, UUID shipmentId, UUID actorUserId) {
        TmsTrip trip = get(tripId);
        if (trip.getStatus() == TmsTripStatus.IN_TRANSIT
                || trip.getStatus() == TmsTripStatus.ARRIVED
                || trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot detach while trip is in transit");
        }
        tripShipmentRepository.deleteByTripIdAndShipmentId(tripId, shipmentId);
        TmsShipment shipment = shipmentService.get(shipmentId);
        if (shipment.getStatus() == TmsShipmentStatus.ASSIGNED) {
            shipment.setStatus(shipment.getGroupId() == null ? TmsShipmentStatus.READY : TmsShipmentStatus.GROUPED);
            shipmentRepository.save(shipment);
        }
        recomputeCargoTotals(tripId);
        appendEvent(tripId, TmsTripEventType.SHIPMENT_REMOVED, "Shipment detached", actorUserId,
                Map.of("shipmentId", shipmentId.toString()));
    }

    @Transactional
    public TmsTrip advanceStatus(UUID id, TmsTripStatus targetStatus, UUID actorUserId) {
        TmsTrip trip = get(id);
        Set<TmsTripStatus> allowed = TRANSITIONS.getOrDefault(trip.getStatus(), Set.of());
        if (!allowed.contains(targetStatus)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot transition from " + trip.getStatus() + " to " + targetStatus);
        }
        if (targetStatus == TmsTripStatus.LOADING || targetStatus == TmsTripStatus.DISPATCHED) {
            if (trip.getVehicleId() == null || trip.getDriverId() == null) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Assign vehicle and driver first");
            }
        }
        if (targetStatus == TmsTripStatus.DISPATCHED && trip.getActualDeparture() == null) {
            trip.setActualDeparture(Instant.now());
            syncFleetOnDispatch(trip);
        }
        if (targetStatus == TmsTripStatus.ARRIVED && trip.getActualArrival() == null) {
            trip.setActualArrival(Instant.now());
        }
        if (targetStatus == TmsTripStatus.IN_TRANSIT) {
            for (TmsShipment link : shipmentsOnTrip(id)) {
                link.setStatus(TmsShipmentStatus.IN_TRANSIT);
                shipmentRepository.save(link);
                requestService.syncProgressFromShipments(link.getRequestId());
            }
        }
        if (targetStatus == TmsTripStatus.COMPLETED) {
            trip.setCompletedAt(Instant.now());
            if (trip.getActualArrival() == null) {
                trip.setActualArrival(Instant.now());
            }
            for (TmsShipment shipment : shipmentsOnTrip(id)) {
                if (shipment.getStatus() != TmsShipmentStatus.DELIVERED
                        && shipment.getStatus() != TmsShipmentStatus.FAILED
                        && shipment.getStatus() != TmsShipmentStatus.CANCELLED) {
                    shipment.setStatus(TmsShipmentStatus.DELIVERED);
                    if (shipment.getDeliveredAt() == null) {
                        shipment.setDeliveredAt(Instant.now());
                    }
                    shipmentRepository.save(shipment);
                }
                requestService.syncProgressFromShipments(shipment.getRequestId());
            }
            releaseFleet(trip);
        }
        transition(trip, targetStatus);
        TmsTrip saved = tripRepository.save(trip);
        appendEvent(id, TmsTripEventType.STATUS_CHANGED, "Status -> " + targetStatus, actorUserId,
                Map.of("status", targetStatus.name()));
        return saved;
    }

    @Transactional
    public TmsTrip cancel(UUID id, String reason, UUID actorUserId) {
        TmsTrip trip = get(id);
        if (trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Completed trips cannot be cancelled");
        }
        if (trip.getStatus() == TmsTripStatus.CANCELLED) {
            return trip;
        }
        trip.setStatus(TmsTripStatus.CANCELLED);
        trip.setCancelReason(blankToEmpty(reason));
        trip.setCancelledAt(Instant.now());
        trip.setCancelledByUserId(actorUserId);
        TmsTrip saved = tripRepository.save(trip);
        for (TmsShipment shipment : shipmentsOnTrip(id)) {
            if (shipment.getStatus() != TmsShipmentStatus.DELIVERED
                    && shipment.getStatus() != TmsShipmentStatus.FAILED) {
                shipment.setStatus(TmsShipmentStatus.READY);
                shipmentRepository.save(shipment);
            }
        }
        releaseFleet(trip);
        appendEvent(id, TmsTripEventType.CANCELLED, "Trip cancelled", actorUserId, Map.of());
        return saved;
    }

    @Transactional
    public TmsShipment confirmDelivery(UUID tripId, UUID shipmentId, UUID actorUserId) {
        get(tripId);
        tripShipmentRepository.findByTripId(tripId).stream()
                .filter(l -> l.getShipmentId().equals(shipmentId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Shipment not on trip"));
        TmsShipment shipment = shipmentService.get(shipmentId);
        shipment.setStatus(TmsShipmentStatus.DELIVERED);
        shipment.setDeliveredAt(Instant.now());
        shipmentRepository.save(shipment);
        requestService.syncProgressFromShipments(shipment.getRequestId());
        appendEvent(tripId, TmsTripEventType.DELIVERY_CONFIRMED, "Delivery confirmed for " + shipment.getNumber(),
                actorUserId, Map.of("shipmentId", shipmentId.toString()));
        return shipment;
    }

    @Transactional
    public TmsShipment failDelivery(UUID tripId, UUID shipmentId, String reason, UUID actorUserId) {
        get(tripId);
        tripShipmentRepository.findByTripId(tripId).stream()
                .filter(l -> l.getShipmentId().equals(shipmentId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Shipment not on trip"));
        TmsShipment shipment = shipmentService.get(shipmentId);
        shipment.setStatus(TmsShipmentStatus.FAILED);
        shipment.setFailedAt(Instant.now());
        shipment.setFailReason(blankToEmpty(reason));
        shipmentRepository.save(shipment);
        requestService.syncProgressFromShipments(shipment.getRequestId());
        appendEvent(tripId, TmsTripEventType.DELIVERY_FAILED, "Delivery failed for " + shipment.getNumber(),
                actorUserId, Map.of("shipmentId", shipmentId.toString()));
        return shipment;
    }

    @Transactional
    public TmsTripStop updateStop(UUID tripId, UUID stopId, TmsStopStatus status, UUID actorUserId) {
        get(tripId);
        TmsTripStop stop = stopRepository.findById(stopId)
                .filter(s -> s.getTripId().equals(tripId))
                .orElseThrow(() -> new ResourceNotFoundException("Stop not found"));
        if (status != null) {
            stop.setStatus(status);
            if (status == TmsStopStatus.ARRIVED && stop.getActualArrival() == null) {
                stop.setActualArrival(Instant.now());
            }
            if (status == TmsStopStatus.DEPARTED && stop.getActualDeparture() == null) {
                stop.setActualDeparture(Instant.now());
            }
        }
        TmsTripStop saved = stopRepository.save(stop);
        appendEvent(tripId, TmsTripEventType.STOP_UPDATED, "Stop " + stop.getSeqNo() + " -> " + saved.getStatus(),
                actorUserId, Map.of("stopId", stopId.toString()));
        return saved;
    }

    private List<StopInput> buildStops(List<StopInput> input, UUID originId, UUID destId) {
        List<StopInput> stops = new ArrayList<>();
        stops.add(new StopInput(originId, TmsStopType.ORIGIN, null, null, ""));
        if (input != null) {
            for (StopInput s : input) {
                if (s == null || s.locationId() == null) {
                    continue;
                }
                if (s.locationId().equals(originId) || s.locationId().equals(destId)) {
                    continue;
                }
                stops.add(new StopInput(
                        s.locationId(),
                        s.stopType() == null ? TmsStopType.STOP : s.stopType(),
                        s.plannedArrival(),
                        s.plannedDeparture(),
                        s.notes()));
            }
        }
        stops.add(new StopInput(destId, TmsStopType.DESTINATION, null, null, ""));
        return stops;
    }

    private void rebuildEndpointStops(UUID tripId, UUID originId, UUID destId) {
        List<TmsTripStop> existing = stopRepository.findByTripIdOrderBySeqNoAsc(tripId);
        List<StopInput> mid = new ArrayList<>();
        for (TmsTripStop s : existing) {
            if (s.getStopType() == TmsStopType.STOP) {
                mid.add(new StopInput(
                        s.getLocationId(), TmsStopType.STOP,
                        s.getPlannedArrival(), s.getPlannedDeparture(), s.getNotes()));
            }
        }
        replaceStops(tripId, originId, destId, mid);
    }

    private void replaceStops(UUID tripId, UUID originId, UUID destId, List<StopInput> midStops) {
        stopRepository.deleteByTripId(tripId);
        entityManager.flush();
        int seq = 1;
        for (StopInput stop : buildStops(midStops, originId, destId)) {
            saveStop(tripId, seq++, stop);
        }
    }

    @Transactional
    public TmsTrip optimizeStops(UUID tripId, UUID actorUserId) {
        TmsTrip trip = get(tripId);
        if (trip.getStatus() == TmsTripStatus.CANCELLED || trip.getStatus() == TmsTripStatus.COMPLETED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Trip is terminal");
        }
        if (trip.getStatus() != TmsTripStatus.PLANNED && trip.getStatus() != TmsTripStatus.ASSIGNED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Stops can only be optimized while planned or assigned");
        }
        List<TmsTripStop> existing = stopRepository.findByTripIdOrderBySeqNoAsc(tripId);
        List<TmsTripStop> mids = existing.stream()
                .filter(s -> s.getStopType() == TmsStopType.STOP)
                .toList();
        if (mids.size() < 2) {
            recalculateRoute(tripId);
            return get(tripId);
        }
        List<TmsRoutingService.LatLng> points = new ArrayList<>();
        TmsLocation origin = fleetService.getLocation(trip.getOriginLocationId());
        points.add(new TmsRoutingService.LatLng(origin.getLatitude(), origin.getLongitude()));
        for (TmsTripStop mid : mids) {
            TmsLocation loc = fleetService.getLocation(mid.getLocationId());
            points.add(new TmsRoutingService.LatLng(loc.getLatitude(), loc.getLongitude()));
        }
        TmsLocation dest = fleetService.getLocation(trip.getDestLocationId());
        points.add(new TmsRoutingService.LatLng(dest.getLatitude(), dest.getLongitude()));

        List<Integer> order = routingService.optimizeMidIndices(points);
        List<StopInput> reordered = new ArrayList<>();
        for (int idx : order) {
            TmsTripStop s = mids.get(idx);
            reordered.add(new StopInput(
                    s.getLocationId(), TmsStopType.STOP,
                    s.getPlannedArrival(), s.getPlannedDeparture(), s.getNotes()));
        }
        replaceStops(tripId, trip.getOriginLocationId(), trip.getDestLocationId(), reordered);
        recalculateRoute(tripId);
        appendEvent(tripId, TmsTripEventType.STOP_UPDATED, "Stops optimized for shorter route", actorUserId, Map.of());
        return get(tripId);
    }

    private void saveStop(UUID tripId, int seqNo, StopInput input) {
        if (input.locationId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "stop locationId is required");
        }
        fleetService.getLocation(input.locationId());
        TmsTripStop stop = new TmsTripStop();
        stop.setTripId(tripId);
        stop.setSeqNo(seqNo);
        stop.setLocationId(input.locationId());
        stop.setStopType(input.stopType() == null ? TmsStopType.STOP : input.stopType());
        stop.setPlannedArrival(input.plannedArrival());
        stop.setPlannedDeparture(input.plannedDeparture());
        stop.setNotes(blankToEmpty(input.notes()));
        stopRepository.save(stop);
    }

    private void recalculateRoute(UUID tripId) {
        TmsTrip trip = get(tripId);
        List<TmsTripStop> stops = stopRepository.findByTripIdOrderBySeqNoAsc(tripId);
        List<UUID> path = new ArrayList<>();
        if (!stops.isEmpty()) {
            for (TmsTripStop stop : stops) {
                path.add(stop.getLocationId());
            }
        } else if (trip.getOriginLocationId() != null && trip.getDestLocationId() != null) {
            path.add(trip.getOriginLocationId());
            path.add(trip.getDestLocationId());
        } else {
            return;
        }
        List<TmsRoutingService.LatLng> points = new ArrayList<>();
        for (UUID locationId : path) {
            TmsLocation loc = fleetService.getLocation(locationId);
            points.add(new TmsRoutingService.LatLng(loc.getLatitude(), loc.getLongitude()));
        }
        double totalKm = routingService.routeDistanceKm(points);
        TmsTransportMode mode = fleetService.getMode(trip.getModeId());
        BigDecimal distance = BigDecimal.valueOf(totalKm).setScale(3, RoundingMode.HALF_UP);
        trip.setDistanceKm(distance);
        trip.setEtaMinutes(geoService.etaMinutes(totalKm, mode.getAvgSpeedKmh()));
        trip.setEstimatedCost(mode.getCostPerKm().multiply(distance).setScale(2, RoundingMode.HALF_UP));
        // co2_g_per_km → kg
        trip.setCo2KgEstimated(
                mode.getCo2GPerKm().multiply(distance)
                        .divide(BigDecimal.valueOf(1000), 3, RoundingMode.HALF_UP));
        if (trip.getScheduledDeparture() != null && trip.getScheduledArrival() == null && trip.getEtaMinutes() != null) {
            int bufferPct = mode.getTransitBufferPct() == null ? 10 : mode.getTransitBufferPct().intValue();
            int etaWithBuffer = trip.getEtaMinutes() + (trip.getEtaMinutes() * bufferPct / 100)
                    + mode.getDefaultLoadMinutes() + mode.getDefaultUnloadMinutes();
            trip.setScheduledArrival(trip.getScheduledDeparture().plus(etaWithBuffer, ChronoUnit.MINUTES));
        }
        applyDefaultWindows(trip, mode);
        tripRepository.save(trip);
    }

    private void applyDefaultWindows(TmsTrip trip, TmsTransportMode mode) {
        if (trip.getScheduledDeparture() != null && trip.getPlannedLoadingAt() == null) {
            trip.setPlannedLoadingAt(
                    trip.getScheduledDeparture().minus(mode.getDefaultLoadMinutes(), ChronoUnit.MINUTES));
        }
        if (trip.getScheduledArrival() != null && trip.getPlannedUnloadAt() == null) {
            trip.setPlannedUnloadAt(trip.getScheduledArrival());
        }
    }

    private void recomputeCargoTotals(UUID tripId) {
        TmsTrip trip = get(tripId);
        BigDecimal weight = BigDecimal.ZERO;
        BigDecimal volume = BigDecimal.ZERO;
        for (TmsShipment s : shipmentsOnTrip(tripId)) {
            weight = weight.add(nz(s.getWeightKg()));
            volume = volume.add(nz(s.getVolumeM3()));
        }
        trip.setTotalWeightKg(weight.setScale(3, RoundingMode.HALF_UP));
        trip.setTotalVolumeM3(volume.setScale(3, RoundingMode.HALF_UP));
        tripRepository.save(trip);
    }

    private void assertCapacity(UUID vehicleId, UUID tripId, TmsShipment incoming) {
        TmsVehicle vehicle = fleetService.getVehicle(vehicleId);
        BigDecimal weight = nz(incoming.getWeightKg());
        BigDecimal volume = nz(incoming.getVolumeM3());
        int pallets = Math.max(0, incoming.getPalletCount());
        for (TmsShipment s : shipmentsOnTrip(tripId)) {
            weight = weight.add(nz(s.getWeightKg()));
            volume = volume.add(nz(s.getVolumeM3()));
            pallets += Math.max(0, s.getPalletCount());
        }
        if (vehicle.getMaxWeightKg().compareTo(BigDecimal.ZERO) > 0
                && weight.compareTo(vehicle.getMaxWeightKg()) > 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Exceeds vehicle max weight");
        }
        if (vehicle.getMaxVolumeM3().compareTo(BigDecimal.ZERO) > 0
                && volume.compareTo(vehicle.getMaxVolumeM3()) > 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Exceeds vehicle max volume");
        }
        if (vehicle.getMaxPallets() > 0 && pallets > vehicle.getMaxPallets()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Exceeds vehicle max pallets");
        }
    }

    int totalPalletsOnTrip(UUID tripId) {
        int pallets = 0;
        for (TmsShipment s : shipmentsOnTrip(tripId)) {
            pallets += Math.max(0, s.getPalletCount());
        }
        return pallets;
    }

    private void syncFleetOnDispatch(TmsTrip trip) {
        fleetService.setVehicleOperationalStatus(trip.getVehicleId(), TmsVehicleOpsStatus.IN_USE);
        fleetService.setDriverOperationalStatus(trip.getDriverId(), TmsDriverOpsStatus.ON_TRIP);
    }

    private void releaseFleet(TmsTrip trip) {
        fleetService.setVehicleOperationalStatus(trip.getVehicleId(), TmsVehicleOpsStatus.AVAILABLE);
        fleetService.setDriverOperationalStatus(trip.getDriverId(), TmsDriverOpsStatus.AVAILABLE);
    }

    private List<TmsShipment> shipmentsOnTrip(UUID tripId) {
        return tripShipmentRepository.findByTripId(tripId).stream()
                .map(l -> shipmentService.get(l.getShipmentId()))
                .toList();
    }

    private void transition(TmsTrip trip, TmsTripStatus target) {
        trip.setStatus(target);
    }

    private void appendEvent(UUID tripId, String eventType, String message, UUID actorUserId, Map<String, String> meta) {
        TmsTripEvent event = new TmsTripEvent();
        event.setTripId(tripId);
        event.setEventType(eventType);
        event.setMessage(blankToEmpty(message));
        event.setActorUserId(actorUserId);
        event.setMetadataJson(metadataToJson(meta));
        eventRepository.save(event);
    }

    private static String metadataToJson(Map<String, String> meta) {
        if (meta == null || meta.isEmpty()) {
            return "{}";
        }
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, String> entry : meta.entrySet()) {
            if (!first) {
                sb.append(',');
            }
            first = false;
            sb.append('"').append(escapeJson(entry.getKey())).append("\":\"")
                    .append(escapeJson(entry.getValue())).append('"');
        }
        sb.append('}');
        return sb.toString();
    }

    private static String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private String nextTripNumber() {
        long next = tripRepository.findMaxNumberSequence() + 1;
        return "TRP-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static String resolveExternalReference(String externalReference, String number) {
        if (externalReference != null && !externalReference.isBlank()) {
            return externalReference.trim();
        }
        return "REF-" + number;
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    private static BigDecimal nonNegative(BigDecimal value, String field) {
        if (value.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
        return value;
    }
}
