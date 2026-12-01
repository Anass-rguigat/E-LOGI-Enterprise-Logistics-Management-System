package com.company.application.tms.web;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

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

import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;
import com.company.application.tms.TmsAnalyticsService;
import com.company.application.tms.TmsIncident;
import com.company.application.tms.TmsIncidentCategory;
import com.company.application.tms.TmsIncidentService;
import com.company.application.tms.TmsIncidentSeverity;
import com.company.application.tms.TmsIncidentStatus;
import com.company.application.tms.TmsPriority;
import com.company.application.tms.TmsRequestService;
import com.company.application.tms.TmsRequestStatus;
import com.company.application.tms.TmsShipment;
import com.company.application.tms.TmsShipmentService;
import com.company.application.tms.TmsShipmentStatus;
import com.company.application.tms.TmsTrip;
import com.company.application.tms.TmsTripService;
import com.company.application.tms.TmsTripStatus;
import com.company.application.tms.web.TmsDtos.AdvanceTripBody;
import com.company.application.tms.web.TmsDtos.AssignGroupBody;
import com.company.application.tms.web.TmsDtos.AssignTripBody;
import com.company.application.tms.web.TmsDtos.AttachShipmentBody;
import com.company.application.tms.web.TmsDtos.CancelRequest;
import com.company.application.tms.web.TmsDtos.CapacityHorizonResponse;
import com.company.application.tms.web.TmsDtos.CapacityVehicleResponse;
import com.company.application.tms.web.TmsDtos.CreateGroupBody;
import com.company.application.tms.web.TmsDtos.CreateRequestBody;
import com.company.application.tms.web.TmsDtos.CreateShipmentBody;
import com.company.application.tms.web.TmsDtos.CreateTripBody;
import com.company.application.tms.web.TmsDtos.UpdateGroupBody;
import com.company.application.tms.web.TmsDtos.UpdateTripBody;
import com.company.application.tms.web.TmsDtos.DashboardResponse;
import com.company.application.tms.web.TmsDtos.PerformanceDayRow;
import com.company.application.tms.web.TmsDtos.PerformanceReportResponse;
import com.company.application.tms.web.TmsDtos.PlanBoardResponse;
import com.company.application.tms.web.TmsDtos.PlanBookingResponse;
import com.company.application.tms.web.TmsDtos.PlanResourceLaneResponse;
import com.company.application.tms.web.TmsDtos.PlanResourcesResponse;
import com.company.application.tms.web.TmsDtos.DeliveryFailBody;
import com.company.application.tms.web.TmsDtos.GroupResponse;
import com.company.application.tms.web.TmsDtos.HistoryEventResponse;
import com.company.application.tms.web.TmsDtos.IncidentAssignRequest;
import com.company.application.tms.web.TmsDtos.IncidentCreateRequest;
import com.company.application.tms.web.TmsDtos.IncidentEscalateRequest;
import com.company.application.tms.web.TmsDtos.IncidentResolveRequest;
import com.company.application.tms.web.TmsDtos.IncidentResponse;
import com.company.application.tms.web.TmsDtos.RequestResponse;
import com.company.application.tms.web.TmsDtos.ScheduleTripBody;
import com.company.application.tms.web.TmsDtos.ShipmentResponse;
import com.company.application.tms.web.TmsDtos.TimelineEventResponse;
import com.company.application.tms.web.TmsDtos.TripResponse;
import com.company.application.tms.web.TmsDtos.TripStopInput;
import com.company.application.tms.web.TmsDtos.TripStopResponse;
import com.company.application.tms.web.TmsDtos.UpdateRequestBody;
import com.company.application.tms.web.TmsDtos.UpdateShipmentBody;
import com.company.application.tms.web.TmsDtos.UpdateStopBody;

@RestController
@RequestMapping("/api/v1/tms")
public class TmsOpsController {

    private final TmsRequestService requestService;
    private final TmsShipmentService shipmentService;
    private final TmsTripService tripService;
    private final TmsIncidentService incidentService;
    private final TmsAnalyticsService analyticsService;

    public TmsOpsController(
            TmsRequestService requestService,
            TmsShipmentService shipmentService,
            TmsTripService tripService,
            TmsIncidentService incidentService,
            TmsAnalyticsService analyticsService
    ) {
        this.requestService = requestService;
        this.shipmentService = shipmentService;
        this.tripService = tripService;
        this.incidentService = incidentService;
        this.analyticsService = analyticsService;
    }

    @GetMapping("/requests")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<RequestResponse> listRequests(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) TmsRequestStatus status,
            @RequestParam(required = false) TmsPriority priority
    ) {
        return requestService.search(organisationId, q, status, priority).stream()
                .map(RequestResponse::from).toList();
    }

    @GetMapping("/requests/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public RequestResponse getRequest(@PathVariable UUID id) {
        return RequestResponse.from(requestService.get(id));
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public RequestResponse createRequest(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateRequestBody body
    ) {
        return RequestResponse.from(requestService.create(
                body.organisationId(),
                body.priority(),
                body.title(),
                body.notes(),
                body.reference(),
                body.logisticsRequestId(),
                body.originLocationId(),
                body.destLocationId(),
                body.modeId(),
                body.serviceType(),
                body.cargoDescription(),
                body.estimatedWeightKg(),
                body.estimatedVolumeM3(),
                body.estimatedPackages(),
                body.palletCount(),
                body.hazmat(),
                body.temperatureControlled(),
                body.customerName(),
                body.contactName(),
                body.contactPhone(),
                body.requestedAt(),
                body.scheduledAt(),
                body.dueAt(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PutMapping("/requests/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public RequestResponse updateRequest(@PathVariable UUID id, @Valid @RequestBody UpdateRequestBody body) {
        return RequestResponse.from(requestService.updateDraft(
                id,
                body.priority(),
                body.title(),
                body.notes(),
                body.reference(),
                body.originLocationId(),
                body.destLocationId(),
                body.modeId(),
                body.serviceType(),
                body.cargoDescription(),
                body.estimatedWeightKg(),
                body.estimatedVolumeM3(),
                body.estimatedPackages(),
                body.palletCount(),
                body.hazmat(),
                body.temperatureControlled(),
                body.customerName(),
                body.contactName(),
                body.contactPhone(),
                body.scheduledAt(),
                body.dueAt()
        ));
    }

    @PostMapping("/requests/{id}/submit")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public RequestResponse submitRequest(@PathVariable UUID id) {
        return RequestResponse.from(requestService.submit(id));
    }

    @PostMapping("/requests/{id}/approve")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public RequestResponse approveRequest(@PathVariable UUID id) {
        return RequestResponse.from(requestService.approve(id));
    }

    @PostMapping("/requests/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CANCEL + "')")
    public RequestResponse cancelRequest(
            @PathVariable UUID id,
            @RequestBody(required = false) CancelRequest body
    ) {
        return RequestResponse.from(requestService.cancel(id, body == null ? null : body.reason()));
    }

    @DeleteMapping("/requests/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public void deleteRequest(@PathVariable UUID id) {
        requestService.softDelete(id);
    }

    @GetMapping("/shipments")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<ShipmentResponse> listShipments(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) TmsShipmentStatus status,
            @RequestParam(required = false) UUID requestId,
            @RequestParam(required = false) UUID groupId
    ) {
        return shipmentService.search(organisationId, q, status, requestId, groupId).stream()
                .map(ShipmentResponse::from).toList();
    }

    @GetMapping("/shipments/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public ShipmentResponse getShipment(@PathVariable UUID id) {
        return ShipmentResponse.from(shipmentService.get(id));
    }

    @PostMapping("/shipments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public ShipmentResponse createShipment(@Valid @RequestBody CreateShipmentBody body) {
        return ShipmentResponse.from(shipmentService.create(
                body.organisationId(),
                body.requestId(),
                body.title(),
                body.notes(),
                body.originLocationId(),
                body.destLocationId(),
                body.weightKg(),
                body.volumeM3(),
                body.packageCount(),
                body.modeId(),
                body.serviceType(),
                body.cargoDescription(),
                body.palletCount(),
                body.hazmat(),
                body.temperatureMinC(),
                body.temperatureMaxC(),
                body.customerReference(),
                body.specialInstructions(),
                body.pickupWindowStart(),
                body.pickupWindowEnd(),
                body.deliveryWindowStart(),
                body.deliveryWindowEnd(),
                body.declaredValue()
        ));
    }

    @PutMapping("/shipments/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public ShipmentResponse updateShipment(@PathVariable UUID id, @Valid @RequestBody UpdateShipmentBody body) {
        return ShipmentResponse.from(shipmentService.update(
                id,
                body.title(),
                body.notes(),
                body.originLocationId(),
                body.destLocationId(),
                body.weightKg(),
                body.volumeM3(),
                body.packageCount(),
                body.modeId(),
                body.serviceType(),
                body.cargoDescription(),
                body.palletCount(),
                body.hazmat(),
                body.temperatureMinC(),
                body.temperatureMaxC(),
                body.customerReference(),
                body.specialInstructions(),
                body.pickupWindowStart(),
                body.pickupWindowEnd(),
                body.deliveryWindowStart(),
                body.deliveryWindowEnd(),
                body.declaredValue()
        ));
    }

    @PostMapping("/shipments/{id}/ready")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public ShipmentResponse readyShipment(@PathVariable UUID id) {
        return ShipmentResponse.from(shipmentService.markReady(id));
    }

    @PostMapping("/shipments/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CANCEL + "')")
    public ShipmentResponse cancelShipment(
            @PathVariable UUID id,
            @RequestBody(required = false) CancelRequest body
    ) {
        return ShipmentResponse.from(shipmentService.cancel(id, body == null ? null : body.reason()));
    }

    @GetMapping("/groups")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<GroupResponse> listGroups(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) String q
    ) {
        return shipmentService.searchGroups(organisationId, q).stream()
                .map(g -> GroupResponse.from(g, shipmentService.countShipmentsInGroup(g.getId())))
                .toList();
    }

    @GetMapping("/groups/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public GroupResponse getGroup(@PathVariable UUID id) {
        return GroupResponse.from(
                shipmentService.getGroup(id),
                shipmentService.countShipmentsInGroup(id));
    }

    @PostMapping("/groups")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public GroupResponse createGroup(@Valid @RequestBody CreateGroupBody body) {
        var created = shipmentService.createGroup(
                body.organisationId(), body.name(), body.notes(), body.code());
        return GroupResponse.from(created, 0);
    }

    @PutMapping("/groups/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public GroupResponse updateGroup(@PathVariable UUID id, @Valid @RequestBody UpdateGroupBody body) {
        var updated = shipmentService.updateGroup(id, body.name(), body.notes(), body.code());
        return GroupResponse.from(updated, shipmentService.countShipmentsInGroup(id));
    }

    @DeleteMapping("/groups/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public void deleteGroup(@PathVariable UUID id) {
        shipmentService.softDeleteGroup(id);
    }

    @PostMapping("/shipments/{id}/group")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public ShipmentResponse assignGroup(@PathVariable UUID id, @Valid @RequestBody AssignGroupBody body) {
        return ShipmentResponse.from(shipmentService.assignToGroup(id, body.groupId()));
    }

    @PostMapping("/shipments/{id}/ungroup")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public ShipmentResponse ungroupShipment(@PathVariable UUID id) {
        return ShipmentResponse.from(shipmentService.ungroup(id));
    }

    @GetMapping("/trips")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<TripResponse> listTrips(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) TmsTripStatus status
    ) {
        return tripService.search(organisationId, q, status).stream().map(this::toTripDetail).toList();
    }

    @GetMapping("/trips/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public TripResponse getTrip(@PathVariable UUID id) {
        return toTripDetail(tripService.get(id));
    }

    @PostMapping("/trips")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public TripResponse createTrip(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateTripBody body
    ) {
        List<TmsTripService.StopInput> stops = body.stops() == null ? List.of()
                : body.stops().stream().map(TripStopInput::toStopInput).toList();
        return toTripDetail(tripService.create(
                new TmsTripService.CreateTripCommand(
                        body.organisationId(),
                        body.title(),
                        body.notes(),
                        body.priority(),
                        body.serviceType(),
                        body.externalReference(),
                        body.modeId(),
                        body.originLocationId(),
                        body.destLocationId(),
                        body.scheduledDeparture(),
                        body.scheduledArrival(),
                        body.plannedLoadingAt(),
                        body.plannedUnloadAt(),
                        stops
                ),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PutMapping("/trips/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public TripResponse updateTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody UpdateTripBody body
    ) {
        List<TmsTripService.StopInput> stops = body.stops() == null ? null
                : body.stops().stream().map(TripStopInput::toStopInput).toList();
        return toTripDetail(tripService.update(
                id,
                new TmsTripService.UpdateTripCommand(
                        body.title(),
                        body.notes(),
                        body.priority(),
                        body.serviceType(),
                        body.externalReference(),
                        body.modeId(),
                        body.originLocationId(),
                        body.destLocationId(),
                        body.plannedLoadingAt(),
                        body.plannedUnloadAt(),
                        body.odometerStartKm(),
                        body.odometerEndKm(),
                        body.actualDistanceKm(),
                        stops
                ),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PostMapping("/trips/{id}/optimize-stops")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public TripResponse optimizeTripStops(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return toTripDetail(tripService.optimizeStops(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/trips/{id}/schedule")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CREATE + "')")
    public TripResponse scheduleTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ScheduleTripBody body
    ) {
        return toTripDetail(tripService.schedule(
                id, body.scheduledDeparture(), body.scheduledArrival(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/trips/{id}/assign")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_ASSIGN + "')")
    public TripResponse assignTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AssignTripBody body
    ) {
        return toTripDetail(tripService.assignVehicleAndDriver(
                id, body.vehicleId(), body.driverId(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/trips/{id}/shipments")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_ASSIGN + "')")
    public TripResponse attachShipment(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AttachShipmentBody body
    ) {
        tripService.attachShipment(id, body.shipmentId(),
                principal == null ? null : principal.getUser().getId());
        return toTripDetail(tripService.get(id));
    }

    @DeleteMapping("/trips/{id}/shipments/{shipmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_ASSIGN + "')")
    public void detachShipment(
            @PathVariable UUID id,
            @PathVariable UUID shipmentId,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        tripService.detachShipment(id, shipmentId,
                principal == null ? null : principal.getUser().getId());
    }

    @PostMapping("/trips/{id}/advance")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public TripResponse advanceTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AdvanceTripBody body
    ) {
        return toTripDetail(tripService.advanceStatus(
                id, body.status(), principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/trips/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_CANCEL + "')")
    public TripResponse cancelTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) CancelRequest body
    ) {
        return toTripDetail(tripService.cancel(
                id, body == null ? null : body.reason(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/trips/{tripId}/shipments/{shipmentId}/confirm-delivery")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public ShipmentResponse confirmDelivery(
            @PathVariable UUID tripId,
            @PathVariable UUID shipmentId,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ShipmentResponse.from(tripService.confirmDelivery(
                tripId, shipmentId, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/trips/{tripId}/shipments/{shipmentId}/fail-delivery")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public ShipmentResponse failDelivery(
            @PathVariable UUID tripId,
            @PathVariable UUID shipmentId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) DeliveryFailBody body
    ) {
        return ShipmentResponse.from(tripService.failDelivery(
                tripId, shipmentId, body == null ? null : body.reason(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PutMapping("/trips/{tripId}/stops/{stopId}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public TripStopResponse updateStop(
            @PathVariable UUID tripId,
            @PathVariable UUID stopId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody UpdateStopBody body
    ) {
        return TripStopResponse.from(tripService.updateStop(
                tripId, stopId, body.status(),
                principal == null ? null : principal.getUser().getId()));
    }

    @GetMapping("/trips/{id}/timeline")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<TimelineEventResponse> tripTimeline(@PathVariable UUID id) {
        return tripService.timeline(id).stream().map(TimelineEventResponse::from).toList();
    }

    @GetMapping("/plan")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public PlanBoardResponse plan(
            @RequestParam UUID organisationId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        TmsTripService.PlanBoard board = tripService.planBoard(organisationId, from, to);
        return new PlanBoardResponse(
                board.scheduled().stream().map(this::toTripDetail).toList(),
                board.unscheduled().stream().map(this::toTripDetail).toList()
        );
    }

    @GetMapping("/plan/resources")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public PlanResourcesResponse planResources(
            @RequestParam UUID organisationId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        TmsAnalyticsService.PlanResources resources = analyticsService.planResources(organisationId, from, to);
        return new PlanResourcesResponse(
                resources.vehicles().stream().map(this::toLane).toList(),
                resources.drivers().stream().map(this::toLane).toList()
        );
    }

    @GetMapping("/capacity")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public CapacityHorizonResponse capacity(
            @RequestParam UUID organisationId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        TmsAnalyticsService.CapacityHorizon horizon = analyticsService.capacityHorizon(organisationId, from, to);
        return new CapacityHorizonResponse(
                horizon.from(),
                horizon.to(),
                horizon.vehicles().stream()
                        .map(v -> new CapacityVehicleResponse(
                                v.vehicleId(), v.code(), v.plateNumber(), v.operationalStatus(),
                                v.maxWeightKg(), v.maxVolumeM3(), v.maxPallets(),
                                v.bookedWeightKg(), v.bookedVolumeM3(), v.bookedPallets(),
                                v.overlappingTrips(), v.weightUtilizationPct(),
                                v.volumeUtilizationPct(), v.palletUtilizationPct()))
                        .toList()
        );
    }

    @GetMapping("/reports/performance")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DASHBOARD + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public PerformanceReportResponse performanceReport(
            @RequestParam UUID organisationId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        return toPerformance(analyticsService.performance(organisationId, from, to));
    }

    @GetMapping(value = "/reports/performance.csv", produces = "text/csv")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DASHBOARD + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> performanceReportCsv(
            @RequestParam UUID organisationId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        String csv = analyticsService.performanceCsv(organisationId, from, to);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"tms-performance.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DASHBOARD + "')")
    @Transactional(readOnly = true)
    public DashboardResponse dashboard(@RequestParam UUID organisationId) {
        return DashboardResponse.from(tripService.dashboard(organisationId));
    }

    private PlanResourceLaneResponse toLane(TmsAnalyticsService.ResourceLane lane) {
        return new PlanResourceLaneResponse(
                lane.resourceId(),
                lane.resourceType(),
                lane.code(),
                lane.label(),
                lane.operationalStatus(),
                lane.bookings().stream()
                        .map(b -> new PlanBookingResponse(
                                b.tripId(), b.tripNumber(), b.title(), b.status(),
                                b.scheduledDeparture(), b.scheduledArrival(),
                                b.totalWeightKg(), b.totalVolumeM3(), b.totalPallets()))
                        .toList()
        );
    }

    private PerformanceReportResponse toPerformance(TmsAnalyticsService.PerformanceReport report) {
        return new PerformanceReportResponse(
                report.from(),
                report.to(),
                report.tripsCompleted(),
                report.tripsCancelled(),
                report.tripsActive(),
                report.tripsScheduled(),
                report.onTimeArrivalPct(),
                report.deliveryOtifPct(),
                report.avgDistanceKm(),
                report.avgEtaMinutes(),
                report.fleetUtilizationPct(),
                report.openIncidents(),
                report.escalatedIncidents(),
                report.criticalIncidents(),
                report.daily().stream()
                        .map(d -> new PerformanceDayRow(
                                d.day(), d.tripsCompleted(), d.tripsCancelled(),
                                d.deliveriesOk(), d.deliveriesFailed(), d.incidents()))
                        .toList()
        );
    }

    @GetMapping("/history")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<HistoryEventResponse> history(
            @RequestParam(required = false) UUID organisationId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "100") int limit
    ) {
        return tripService.searchHistory(organisationId, from, to, eventType, q, limit).stream()
                .map(HistoryEventResponse::from).toList();
    }

    @GetMapping("/incidents")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_INCIDENT + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<IncidentResponse> listIncidents(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) TmsIncidentStatus status,
            @RequestParam(required = false) TmsIncidentSeverity severity,
            @RequestParam(required = false) TmsIncidentCategory category,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID shipmentId
    ) {
        return incidentService.search(organisationId, q, status, severity, category, tripId, shipmentId)
                .stream()
                .map(this::toIncidentResponse)
                .toList();
    }

    @GetMapping("/incidents/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_INCIDENT + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public IncidentResponse getIncident(@PathVariable UUID id) {
        return toIncidentResponse(incidentService.get(id));
    }

    @PostMapping("/incidents")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_INCIDENT + "')")
    public IncidentResponse createIncident(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody IncidentCreateRequest body
    ) {
        return toIncidentResponse(incidentService.create(
                body.organisationId(),
                body.tripId(),
                body.shipmentId(),
                body.category(),
                body.severity(),
                body.title(),
                body.description(),
                body.locationNote(),
                body.assigneeEmployeeId(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PostMapping("/incidents/{id}/assign")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_INCIDENT + "')")
    public IncidentResponse assignIncident(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody IncidentAssignRequest body
    ) {
        return toIncidentResponse(incidentService.assign(
                id, body.employeeId(), principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/incidents/{id}/escalate")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_INCIDENT + "')")
    public IncidentResponse escalateIncident(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) IncidentEscalateRequest body
    ) {
        return toIncidentResponse(incidentService.escalate(
                id, body == null ? null : body.reason(),
                principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/incidents/{id}/resolve")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_INCIDENT + "')")
    public IncidentResponse resolveIncident(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) IncidentResolveRequest body
    ) {
        return toIncidentResponse(incidentService.resolve(
                id, body == null ? null : body.resolutionNotes(),
                principal == null ? null : principal.getUser().getId()));
    }

    private TripResponse toTripDetail(TmsTrip trip) {
        return TripResponse.from(
                trip,
                tripService.listStops(trip.getId()),
                tripService.listTripShipments(trip.getId())
        );
    }

    private IncidentResponse toIncidentResponse(TmsIncident incident) {
        String tripNumber = null;
        String shipmentNumber = null;
        if (incident.getTripId() != null) {
            try {
                tripNumber = tripService.get(incident.getTripId()).getNumber();
            } catch (RuntimeException ignored) {
                tripNumber = null;
            }
        }
        if (incident.getShipmentId() != null) {
            try {
                TmsShipment shipment = shipmentService.get(incident.getShipmentId());
                shipmentNumber = shipment.getNumber();
            } catch (RuntimeException ignored) {
                shipmentNumber = null;
            }
        }
        return IncidentResponse.from(incident, tripNumber, shipmentNumber);
    }
}