package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeService;

@Service
public class TmsTrackingService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final double EARTH_RADIUS_M = 6_371_000d;

    private final TmsVehicleRepository vehicleRepository;
    private final TmsVehiclePositionRepository positionRepository;
    private final TmsGeofenceRepository geofenceRepository;
    private final TmsGeofenceEventRepository geofenceEventRepository;
    private final TmsTrackingAlertRepository alertRepository;
    private final TmsPublicTrackingTokenRepository tokenRepository;
    private final TmsTripRepository tripRepository;
    private final TmsTripShipmentRepository tripShipmentRepository;
    private final TmsTripEventRepository eventRepository;
    private final TmsShipmentRepository shipmentRepository;
    private final TmsLocationRepository locationRepository;
    private final TmsLoadingPlanLineRepository loadingPlanLineRepository;
    private final TmsTripStopRepository tripStopRepository;
    private final TmsDriverRepository driverRepository;
    private final TmsFleetService fleetService;
    private final TmsShipmentService shipmentService;
    private final TmsTripService tripService;
    private final TmsTrackingRealtimePublisher realtimePublisher;
    private final TmsRoutingService routingService;
    private final TmsGeoService geoService;
    private final EmployeeService employeeService;

    public TmsTrackingService(
            TmsVehicleRepository vehicleRepository,
            TmsVehiclePositionRepository positionRepository,
            TmsGeofenceRepository geofenceRepository,
            TmsGeofenceEventRepository geofenceEventRepository,
            TmsTrackingAlertRepository alertRepository,
            TmsPublicTrackingTokenRepository tokenRepository,
            TmsTripRepository tripRepository,
            TmsTripShipmentRepository tripShipmentRepository,
            TmsTripEventRepository eventRepository,
            TmsShipmentRepository shipmentRepository,
            TmsLocationRepository locationRepository,
            TmsLoadingPlanLineRepository loadingPlanLineRepository,
            TmsTripStopRepository tripStopRepository,
            TmsDriverRepository driverRepository,
            TmsFleetService fleetService,
            TmsShipmentService shipmentService,
            TmsTripService tripService,
            TmsTrackingRealtimePublisher realtimePublisher,
            TmsRoutingService routingService,
            TmsGeoService geoService,
            EmployeeService employeeService
    ) {
        this.vehicleRepository = vehicleRepository;
        this.positionRepository = positionRepository;
        this.geofenceRepository = geofenceRepository;
        this.geofenceEventRepository = geofenceEventRepository;
        this.alertRepository = alertRepository;
        this.tokenRepository = tokenRepository;
        this.tripRepository = tripRepository;
        this.tripShipmentRepository = tripShipmentRepository;
        this.eventRepository = eventRepository;
        this.shipmentRepository = shipmentRepository;
        this.locationRepository = locationRepository;
        this.loadingPlanLineRepository = loadingPlanLineRepository;
        this.tripStopRepository = tripStopRepository;
        this.driverRepository = driverRepository;
        this.fleetService = fleetService;
        this.shipmentService = shipmentService;
        this.tripService = tripService;
        this.realtimePublisher = realtimePublisher;
        this.routingService = routingService;
        this.geoService = geoService;
        this.employeeService = employeeService;
    }

    @Transactional(readOnly = true)
    public List<LiveVehicleView> liveVehicles(UUID organisationId) {
        requireOrg(organisationId);
        Map<UUID, TmsTrip> activeByVehicle = new HashMap<>();
        for (TmsTrip trip : tripRepository.findActiveByOrganisationId(organisationId)) {
            if (trip.getVehicleId() == null) continue;
            activeByVehicle.putIfAbsent(trip.getVehicleId(), trip);
        }

        Map<UUID, TmsVehicle> vehicles = new HashMap<>();
        for (TmsVehicle v : vehicleRepository.search(organisationId, true, null, null)) {
            boolean gpsReady = isGpsReady(v);
            if (gpsReady || activeByVehicle.containsKey(v.getId())) {
                vehicles.put(v.getId(), v);
            }
        }
        // GPS-equipped vehicles even if inactive flag edge cases
        for (TmsVehicle v : vehicleRepository
                .findByOrganisationIdAndDeletedAtIsNullAndGpsProviderNot(organisationId, TmsGpsProvider.NONE)) {
            if (isGpsReady(v)) {
                vehicles.putIfAbsent(v.getId(), v);
            }
        }

        List<LiveVehicleView> out = new ArrayList<>();
        for (TmsVehicle v : vehicles.values()) {
            TmsTrip trip = activeByVehicle.get(v.getId());
            if (trip == null) {
                trip = tripRepository.findActiveByVehicleId(v.getId()).stream().findFirst().orElse(null);
            }
            TmsDriver driver = trip != null && trip.getDriverId() != null
                    ? driverRepository.findByIdAndDeletedAtIsNull(trip.getDriverId()).orElse(null)
                    : null;
            TmsLocation origin = trip == null ? null : loc(trip.getOriginLocationId());
            TmsLocation dest = trip == null ? null : loc(trip.getDestLocationId());
            TmsVehiclePosition lastPos = positionRepository
                    .findFirstByVehicleIdOrderByRecordedAtDesc(v.getId()).orElse(null);
            boolean gpsReady = isGpsReady(v);
            boolean hasFix = hasGpsFix(v);
            Instant lastSeen = v.getGpsLastSeenAt();
            BigDecimal accuracy = lastPos == null ? null : lastPos.getAccuracyM();
            out.add(new LiveVehicleView(
                    v.getId(), v.getCode(), v.getPlateNumber(), v.getName(),
                    v.getGpsProvider(), blank(v.getGpsDeviceId()),
                    gpsReady, hasFix,
                    v.getGpsLastLat(), v.getGpsLastLng(), lastSeen,
                    lastPos == null ? null : lastPos.getSpeedKmh(),
                    lastPos == null ? null : lastPos.getHeadingDeg(),
                    accuracy,
                    fixQuality(accuracy),
                    trackingStatus(gpsReady, hasFix, lastSeen),
                    v.getOperationalStatus(),
                    trip == null ? null : trip.getId(),
                    trip == null ? null : trip.getNumber(),
                    trip == null ? null : trip.getStatus(),
                    trip == null ? null : trip.getDriverId(),
                    driver == null ? null : driver.getCode(),
                    cityOf(origin), cityOf(dest),
                    trip == null ? null : trip.getEtaMinutes(),
                    trip != null && isDelayed(trip)
            ));
        }
        out.sort((a, b) -> {
            int ar = trackingRank(a.trackingStatus());
            int br = trackingRank(b.trackingStatus());
            if (ar != br) return Integer.compare(ar, br);
            return a.code().compareToIgnoreCase(b.code());
        });
        return out;
    }

    @Transactional(readOnly = true)
    public List<TmsVehiclePosition> positionHistory(UUID vehicleId, Instant from) {
        TmsVehicle vehicle = fleetService.getVehicle(vehicleId);
        Instant since = from != null ? from : Instant.now().minus(24, ChronoUnit.HOURS);
        return positionRepository.findByVehicleIdAndRecordedAtGreaterThanEqualOrderByRecordedAtAsc(
                vehicle.getId(), since);
    }

    @Transactional(readOnly = true)
    public TripTrackView tripTrack(UUID tripId) {
        TmsTrip trip = tripService.get(tripId);
        TmsLocation origin = loc(trip.getOriginLocationId());
        TmsLocation dest = loc(trip.getDestLocationId());
        List<TmsVehiclePosition> path = positionRepository.findByTripIdOrderByRecordedAtAsc(tripId);
        boolean delayed = isDelayed(trip);
        Instant etaAt = null;
        if (trip.getScheduledArrival() != null) {
            etaAt = trip.getScheduledArrival();
        } else if (trip.getActualDeparture() != null && trip.getEtaMinutes() != null) {
            etaAt = trip.getActualDeparture().plus(trip.getEtaMinutes(), ChronoUnit.MINUTES);
        }

        TmsVehicle vehicle = trip.getVehicleId() == null ? null : fleetService.getVehicle(trip.getVehicleId());
        TmsDriver driver = trip.getDriverId() == null
                ? null
                : driverRepository.findByIdAndDeletedAtIsNull(trip.getDriverId()).orElse(null);

        List<StopView> stops = new ArrayList<>();
        List<TmsRoutingService.LatLng> waypoints = new ArrayList<>();
        if (origin != null && origin.getLatitude() != null && origin.getLongitude() != null) {
            waypoints.add(new TmsRoutingService.LatLng(origin.getLatitude(), origin.getLongitude()));
        }
        for (TmsTripStop stop : tripStopRepository.findByTripIdOrderBySeqNoAsc(tripId)) {
            TmsLocation stopLoc = loc(stop.getLocationId());
            stops.add(new StopView(
                    stop.getId(), stop.getSeqNo(), stop.getStopType(), stop.getStatus(),
                    stop.getLocationId(),
                    stopLoc == null ? null : stopLoc.getCode(),
                    stopLoc == null ? null : stopLoc.getName(),
                    cityOf(stopLoc),
                    stopLoc == null ? null : stopLoc.getLatitude(),
                    stopLoc == null ? null : stopLoc.getLongitude(),
                    stop.getPlannedArrival(), stop.getActualArrival(),
                    stop.getPlannedDeparture(), stop.getActualDeparture()
                ));
            if (stopLoc != null && stopLoc.getLatitude() != null && stopLoc.getLongitude() != null
                    && stop.getStopType() != TmsStopType.ORIGIN && stop.getStopType() != TmsStopType.DESTINATION) {
                waypoints.add(new TmsRoutingService.LatLng(stopLoc.getLatitude(), stopLoc.getLongitude()));
            }
        }
        if (dest != null && dest.getLatitude() != null && dest.getLongitude() != null) {
            waypoints.add(new TmsRoutingService.LatLng(dest.getLatitude(), dest.getLongitude()));
        }
        List<TmsRoutingService.LatLng> unique = new ArrayList<>();
        for (TmsRoutingService.LatLng wp : waypoints) {
            if (unique.isEmpty() || !samePoint(unique.get(unique.size() - 1), wp)) {
                unique.add(wp);
            }
        }
        TmsRoutingService.RoadRoute planned = routingService.routeGeometry(unique);
        List<LivePoint> plannedRoute = planned.points().stream()
                .map(p -> new LivePoint(p.lat(), p.lon(), null))
                .toList();

        BigDecimal actualDistance = trip.getActualDistanceKm();
        if ((actualDistance == null || actualDistance.signum() == 0) && path.size() >= 2) {
            actualDistance = pathDistanceKm(path);
        }

        return new TripTrackView(
                trip.getId(), trip.getNumber(), trip.getStatus(), trip.getVehicleId(),
                vehicle == null ? null : vehicle.getCode(),
                vehicle == null ? null : vehicle.getPlateNumber(),
                trip.getDriverId(),
                driver == null ? null : driver.getCode(),
                trip.getScheduledDeparture(), trip.getActualDeparture(),
                trip.getScheduledArrival(), trip.getActualArrival(),
                trip.getEtaMinutes(), etaAt, delayed,
                planned.distanceKm().signum() > 0 ? planned.distanceKm() : trip.getDistanceKm(),
                actualDistance,
                planned.fromRoadNetwork(),
                point(origin), point(dest),
                plannedRoute, stops, path
        );
    }

    @Transactional
    public TmsVehiclePosition ingest(
            UUID organisationId,
            UUID vehicleId,
            String deviceId,
            BigDecimal latitude,
            BigDecimal longitude,
            BigDecimal speedKmh,
            BigDecimal headingDeg,
            BigDecimal accuracyM,
            Instant recordedAt,
            TmsPositionSource source,
            UUID tripId,
            String rawPayload
    ) {
        if (latitude == null || longitude == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "latitude and longitude required");
        }
        TmsVehicle vehicle = resolveVehicle(organisationId, vehicleId, deviceId);
        if (vehicle.getGpsProvider() == TmsGpsProvider.NONE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "Vehicle has no GPS provider configured — set provider and device id first");
        }
        if (vehicle.getGpsDeviceId() == null || vehicle.getGpsDeviceId().isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Vehicle has no GPS device id");
        }

        Instant now = Instant.now();
        Instant at = recordedAt != null ? recordedAt : now;
        // Never let client clocks push "live" into the future or deep past.
        if (at.isAfter(now.plusSeconds(30))) {
            at = now;
        }
        if (source == TmsPositionSource.MOBILE && at.isBefore(now.minus(5, ChronoUnit.MINUTES))) {
            at = now;
        }
        UUID activeTripId = tripId;
        if (activeTripId == null) {
            activeTripId = tripRepository.findActiveByVehicleId(vehicle.getId()).stream()
                    .findFirst().map(TmsTrip::getId).orElse(null);
        }

        Instant previousSeen = vehicle.getGpsLastSeenAt();
        TmsVehiclePosition pos = new TmsVehiclePosition();
        pos.setOrganisationId(vehicle.getOrganisationId());
        pos.setVehicleId(vehicle.getId());
        pos.setTripId(activeTripId);
        pos.setRecordedAt(at);
        pos.setLatitude(latitude);
        pos.setLongitude(longitude);
        pos.setSpeedKmh(speedKmh);
        pos.setHeadingDeg(headingDeg);
        pos.setAccuracyM(accuracyM);
        pos.setSource(source == null ? TmsPositionSource.PROVIDER : source);
        pos.setRawPayload(rawPayload == null ? "" : rawPayload);
        pos = positionRepository.save(pos);

        vehicle.setGpsLastSeenAt(at);
        vehicle.setGpsLastLat(latitude);
        vehicle.setGpsLastLng(longitude);
        vehicleRepository.save(vehicle);

        evaluateGeofences(vehicle, activeTripId, latitude, longitude, at);
        if (activeTripId != null) {
            TmsTrip trip = tripService.get(activeTripId);
            maybeDelayAlert(trip);
            // High-frequency mobile pings must not flood the trip timeline.
            if (source != TmsPositionSource.MOBILE) {
                appendTripEvent(activeTripId, TmsTripEventType.GPS_POSITION,
                        "GPS update " + latitude + "," + longitude, null);
            } else if (previousSeen == null || previousSeen.isBefore(now.minus(2, ChronoUnit.MINUTES))) {
                appendTripEvent(activeTripId, TmsTripEventType.GPS_SHARE_START,
                        "Driver live location sharing started", null);
            }
        }

        String quality = fixQuality(accuracyM);
        String status = trackingStatus(true, true, at);
        Map<String, Object> payload = new HashMap<>();
        payload.put("vehicleId", vehicle.getId().toString());
        payload.put("tripId", activeTripId == null ? null : activeTripId.toString());
        payload.put("latitude", latitude);
        payload.put("longitude", longitude);
        payload.put("recordedAt", at.toString());
        payload.put("speedKmh", speedKmh);
        payload.put("headingDeg", headingDeg);
        payload.put("accuracyM", accuracyM);
        payload.put("fixQuality", quality);
        payload.put("trackingStatus", status);
        payload.put("source", pos.getSource().name());
        realtimePublisher.publishVehiclePosition(vehicle.getOrganisationId(), payload);
        if (activeTripId != null) {
            realtimePublisher.publishTripEvent(vehicle.getOrganisationId(), activeTripId, payload);
        }
        return pos;
    }

    /**
     * Uber-style: assigned driver shares phone GPS → vehicle shows exact live position on the map.
     * Auto-enables MOBILE provider on the vehicle when none is configured.
     */
    @Transactional
    public TmsVehiclePosition ingestDriverLive(
            UUID actorUserId,
            UUID driverId,
            BigDecimal latitude,
            BigDecimal longitude,
            BigDecimal speedKmh,
            BigDecimal headingDeg,
            BigDecimal accuracyM,
            Instant recordedAt
    ) {
        TmsDriver driver = resolveDriverForLive(actorUserId, driverId);
        TmsTrip trip = tripRepository.findActiveByDriverId(driver.getId()).stream()
                .findFirst()
                .orElseThrow(() -> new ApplicationException(ErrorCode.VALIDATION_FAILED,
                        "No active trip for this driver — assign a vehicle/trip first"));
        if (trip.getVehicleId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Active trip has no vehicle");
        }
        TmsVehicle vehicle = fleetService.getVehicle(trip.getVehicleId());
        enableMobileGpsIfNeeded(vehicle, driver);

        return ingest(
                vehicle.getOrganisationId(),
                vehicle.getId(),
                vehicle.getGpsDeviceId(),
                latitude,
                longitude,
                speedKmh,
                headingDeg,
                accuracyM,
                recordedAt,
                TmsPositionSource.MOBILE,
                trip.getId(),
                null
        );
    }

    @Transactional(readOnly = true)
    public DriverLiveSessionView driverLiveSession(UUID actorUserId, UUID driverId) {
        TmsDriver driver = resolveDriverForLive(actorUserId, driverId);
        TmsTrip trip = tripRepository.findActiveByDriverId(driver.getId()).stream()
                .findFirst().orElse(null);
        if (trip == null) {
            return new DriverLiveSessionView(
                    driver.getId(), driver.getCode(),
                    null, null, null, null, null, null,
                    null, null, null, null,
                    null, null, null, null,
                    false, null
            );
        }
        TmsVehicle vehicle = trip.getVehicleId() == null ? null : fleetService.getVehicle(trip.getVehicleId());
        TmsLocation origin = loc(trip.getOriginLocationId());
        TmsLocation dest = loc(trip.getDestLocationId());
        // Next unfinished stop is the navigation TARGET (Uber-style waypoint).
        TmsLocation targetLoc = dest;
        String targetLabel = cityOf(dest);
        String targetKind = "DESTINATION";
        for (TmsTripStop stop : tripStopRepository.findByTripIdOrderBySeqNoAsc(trip.getId())) {
            if (stop.getStopType() == TmsStopType.ORIGIN) {
                continue;
            }
            if (stop.getStatus() == TmsStopStatus.DEPARTED
                    || stop.getStatus() == TmsStopStatus.SKIPPED
                    || stop.getStatus() == TmsStopStatus.FAILED) {
                continue;
            }
            TmsLocation stopLoc = loc(stop.getLocationId());
            if (stopLoc != null && stopLoc.getLatitude() != null && stopLoc.getLongitude() != null) {
                targetLoc = stopLoc;
                targetLabel = cityOf(stopLoc);
                if (targetLabel == null || targetLabel.isBlank()) {
                    targetLabel = stopLoc.getName();
                }
                targetKind = stop.getStopType() == TmsStopType.DESTINATION ? "DESTINATION" : "STOP";
                break;
            }
        }
        LivePoint last = vehicle != null && hasGpsFix(vehicle)
                ? new LivePoint(vehicle.getGpsLastLat(), vehicle.getGpsLastLng(), vehicle.getGpsLastSeenAt())
                : null;
        boolean sharing = last != null
                && last.at() != null
                && last.at().isAfter(Instant.now().minus(LIVE_MAX_AGE_SECONDS, ChronoUnit.SECONDS));
        return new DriverLiveSessionView(
                driver.getId(), driver.getCode(),
                trip.getId(), trip.getNumber(), trip.getStatus(),
                vehicle == null ? null : vehicle.getId(),
                vehicle == null ? null : vehicle.getCode(),
                vehicle == null ? null : vehicle.getPlateNumber(),
                cityOf(origin), cityOf(dest),
                point(origin), point(dest),
                targetLabel, targetKind, point(targetLoc),
                targetLoc == null ? null : blank(targetLoc.getAddress()),
                sharing, last
        );
    }

    private TmsDriver resolveDriverForLive(UUID actorUserId, UUID driverId) {
        if (driverId != null) {
            return driverRepository.findByIdAndDeletedAtIsNull(driverId)
                    .orElseThrow(() -> new ResourceNotFoundException("Driver not found"));
        }
        if (actorUserId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "driverId is required");
        }
        Employee employee = employeeService.findByUserId(actorUserId).orElse(null);
        if (employee == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED,
                    "No employee linked to this user — pick a driver or link HR employee");
        }
        return driverRepository.findByEmployeeIdAndDeletedAtIsNull(employee.getId())
                .orElseThrow(() -> new ApplicationException(ErrorCode.VALIDATION_FAILED,
                        "No TMS driver profile for your employee — pick a driver id"));
    }

    private void enableMobileGpsIfNeeded(TmsVehicle vehicle, TmsDriver driver) {
        boolean changed = false;
        if (vehicle.getGpsProvider() == TmsGpsProvider.NONE) {
            vehicle.setGpsProvider(TmsGpsProvider.MOBILE);
            changed = true;
        }
        if (vehicle.getGpsDeviceId() == null || vehicle.getGpsDeviceId().isBlank()) {
            vehicle.setGpsDeviceId("DRV-" + driver.getCode());
            changed = true;
        }
        if (changed) {
            vehicleRepository.save(vehicle);
        }
    }

    @Transactional(readOnly = true)
    public List<TmsGeofence> listGeofences(UUID organisationId) {
        requireOrg(organisationId);
        return geofenceRepository.findByOrganisationIdAndDeletedAtIsNullOrderByNameAsc(organisationId);
    }

    @Transactional
    public TmsGeofence createGeofence(
            UUID organisationId, String name, UUID locationId,
            BigDecimal centerLat, BigDecimal centerLng, BigDecimal radiusM,
            TmsGeofenceTrigger triggerOn, String notes
    ) {
        requireOrg(organisationId);
        BigDecimal lat = centerLat;
        BigDecimal lng = centerLng;
        if (locationId != null) {
            TmsLocation location = fleetService.getLocation(locationId);
            if (location.getLatitude() != null && location.getLongitude() != null) {
                lat = location.getLatitude();
                lng = location.getLongitude();
            }
        }
        if (lat == null || lng == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "center coordinates required");
        }
        TmsGeofence g = new TmsGeofence();
        g.setOrganisationId(organisationId);
        g.setName(requireName(name));
        g.setLocationId(locationId);
        g.setCenterLat(lat);
        g.setCenterLng(lng);
        g.setRadiusM(radiusM == null || radiusM.compareTo(BigDecimal.ZERO) <= 0
                ? new BigDecimal("250") : radiusM);
        g.setTriggerOn(triggerOn == null ? TmsGeofenceTrigger.BOTH : triggerOn);
        g.setNotes(blank(notes));
        g.setActive(true);
        return geofenceRepository.save(g);
    }

    @Transactional
    public TmsGeofence updateGeofence(
            UUID id, String name, BigDecimal centerLat, BigDecimal centerLng,
            BigDecimal radiusM, TmsGeofenceTrigger triggerOn, Boolean active, String notes
    ) {
        TmsGeofence g = geofenceRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Geofence not found"));
        if (name != null) g.setName(requireName(name));
        if (centerLat != null) g.setCenterLat(centerLat);
        if (centerLng != null) g.setCenterLng(centerLng);
        if (radiusM != null) g.setRadiusM(radiusM);
        if (triggerOn != null) g.setTriggerOn(triggerOn);
        if (active != null) g.setActive(active);
        if (notes != null) g.setNotes(blank(notes));
        return geofenceRepository.save(g);
    }

    @Transactional
    public void deleteGeofence(UUID id) {
        TmsGeofence g = geofenceRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Geofence not found"));
        g.setDeletedAt(Instant.now());
        g.setActive(false);
        geofenceRepository.save(g);
    }

    @Transactional(readOnly = true)
    public List<TmsGeofenceEvent> listGeofenceEvents(UUID organisationId) {
        requireOrg(organisationId);
        return geofenceEventRepository.findByOrganisationIdOrderByOccurredAtDesc(organisationId);
    }

    @Transactional(readOnly = true)
    public List<TmsTrackingAlert> listAlerts(UUID organisationId, boolean openOnly) {
        requireOrg(organisationId);
        if (openOnly) {
            return alertRepository.findByOrganisationIdAndAcknowledgedFalseOrderByCreatedAtDesc(organisationId);
        }
        return alertRepository.findByOrganisationIdOrderByCreatedAtDesc(organisationId);
    }

    @Transactional
    public TmsTrackingAlert acknowledgeAlert(UUID id) {
        TmsTrackingAlert a = alertRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found"));
        a.setAcknowledged(true);
        a.setAcknowledgedAt(Instant.now());
        return alertRepository.save(a);
    }

    @Transactional(readOnly = true)
    public List<TmsShipment> lookupShipments(UUID organisationId, String q) {
        requireOrg(organisationId);
        if (q == null || q.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "q is required");
        }
        String query = q.trim();
        Map<UUID, TmsShipment> byId = new HashMap<>();
        for (TmsShipment s : shipmentRepository.search(organisationId, query, null, null, null)) {
            byId.put(s.getId(), s);
        }
        // QR/barcode scans often encode the loading-line barcode rather than shipment number.
        for (UUID shipmentId : loadingPlanLineRepository.findShipmentIdsByBarcodeQuery(organisationId, query)) {
            if (byId.containsKey(shipmentId)) {
                continue;
            }
            shipmentRepository.findByIdAndDeletedAtIsNull(shipmentId).ifPresent(s -> {
                if (organisationId.equals(s.getOrganisationId())) {
                    byId.put(s.getId(), s);
                }
            });
        }
        return new ArrayList<>(byId.values());
    }

    @Transactional(readOnly = true)
    public ShipmentTrackView shipmentTimeline(UUID shipmentId) {
        TmsShipment shipment = shipmentService.get(shipmentId);
        UUID tripId = tripShipmentRepository.findByShipmentId(shipmentId)
                .map(TmsTripShipment::getTripId).orElse(null);
        TmsTrip trip = tripId == null ? null : tripService.get(tripId);
        List<TmsTripEvent> events = tripId == null
                ? List.of()
                : eventRepository.findByTripIdOrderByCreatedAtAsc(tripId);
        TmsLocation origin = loc(shipment.getOriginLocationId());
        TmsLocation dest = loc(shipment.getDestLocationId());
        boolean delayed = trip != null && isDelayed(trip);
        LivePoint lastPos = null;
        TmsVehicle vehicle = null;
        TmsDriver driver = null;
        List<TmsVehiclePosition> positions = List.of();
        List<LivePoint> plannedRoute = List.of();
        boolean plannedFromRoad = false;
        if (trip != null) {
            if (trip.getVehicleId() != null) {
                vehicle = fleetService.getVehicle(trip.getVehicleId());
                if (hasGpsFix(vehicle)) {
                    lastPos = new LivePoint(
                            vehicle.getGpsLastLat(), vehicle.getGpsLastLng(), vehicle.getGpsLastSeenAt());
                }
            }
            if (trip.getDriverId() != null) {
                driver = driverRepository.findByIdAndDeletedAtIsNull(trip.getDriverId()).orElse(null);
            }
            positions = positionRepository.findByTripIdOrderByRecordedAtAsc(tripId);
            List<TmsRoutingService.LatLng> waypoints = new ArrayList<>();
            if (origin != null && origin.getLatitude() != null && origin.getLongitude() != null) {
                waypoints.add(new TmsRoutingService.LatLng(origin.getLatitude(), origin.getLongitude()));
            }
            if (dest != null && dest.getLatitude() != null && dest.getLongitude() != null) {
                waypoints.add(new TmsRoutingService.LatLng(dest.getLatitude(), dest.getLongitude()));
            }
            TmsRoutingService.RoadRoute planned = routingService.routeGeometry(waypoints);
            plannedFromRoad = planned.fromRoadNetwork();
            plannedRoute = planned.points().stream()
                    .map(p -> new LivePoint(p.lat(), p.lon(), null))
                    .toList();
        }
        return new ShipmentTrackView(
                shipment.getId(), shipment.getNumber(), shipment.getCustomerReference(),
                shipment.getStatus(), shipment.getTitle(),
                cityOf(origin), cityOf(dest),
                point(origin), point(dest),
                tripId, trip == null ? null : trip.getNumber(),
                trip == null ? null : trip.getStatus(),
                trip == null ? null : trip.getVehicleId(),
                vehicle == null ? null : vehicle.getCode(),
                vehicle == null ? null : vehicle.getPlateNumber(),
                vehicle != null && isGpsReady(vehicle),
                trip == null ? null : trip.getDriverId(),
                driver == null ? null : driver.getCode(),
                trip == null ? null : trip.getScheduledDeparture(),
                trip == null ? null : trip.getActualDeparture(),
                trip == null ? null : trip.getScheduledArrival(),
                trip == null ? null : trip.getActualArrival(),
                trip == null ? null : trip.getEtaMinutes(),
                delayed, lastPos, plannedFromRoad, plannedRoute, positions, events
        );
    }

    @Transactional
    public IssuedToken issuePublicToken(UUID shipmentId, UUID actorUserId, Instant expiresAt) {
        TmsShipment shipment = shipmentService.get(shipmentId);
        String raw = generateToken();
        String hash = sha256(raw);
        TmsPublicTrackingToken token = new TmsPublicTrackingToken();
        token.setOrganisationId(shipment.getOrganisationId());
        token.setShipmentId(shipmentId);
        token.setTokenHash(hash);
        token.setTokenPrefix(raw.substring(0, Math.min(8, raw.length())));
        token.setExpiresAt(expiresAt != null ? expiresAt : Instant.now().plus(30, ChronoUnit.DAYS));
        token.setCreatedBy(actorUserId);
        token = tokenRepository.save(token);

        UUID tripId = tripShipmentRepository.findByShipmentId(shipmentId)
                .map(TmsTripShipment::getTripId).orElse(null);
        if (tripId != null) {
            appendTripEvent(tripId, TmsTripEventType.PUBLIC_TOKEN_ISSUED,
                    "Public tracking link issued", actorUserId);
        }
        return new IssuedToken(token.getId(), raw, token.getTokenPrefix(), token.getExpiresAt(), shipmentId);
    }

    @Transactional
    public void revokePublicToken(UUID tokenId) {
        TmsPublicTrackingToken token = tokenRepository.findById(tokenId)
                .orElseThrow(() -> new ResourceNotFoundException("Token not found"));
        token.setRevokedAt(Instant.now());
        tokenRepository.save(token);
    }

    @Transactional(readOnly = true)
    public PublicTrackView publicTrack(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResourceNotFoundException("Tracking link not found");
        }
        TmsPublicTrackingToken token = tokenRepository.findByTokenHashAndRevokedAtIsNull(sha256(rawToken.trim()))
                .orElseThrow(() -> new ResourceNotFoundException("Tracking link not found"));
        if (token.getExpiresAt() != null && token.getExpiresAt().isBefore(Instant.now())) {
            throw new ResourceNotFoundException("Tracking link expired");
        }
        ShipmentTrackView full = shipmentTimeline(token.getShipmentId());
        List<PublicEvent> events = full.events().stream()
                .filter(e -> isPublicSafeEvent(e.getEventType()))
                .map(e -> new PublicEvent(e.getEventType(), e.getMessage(), e.getCreatedAt()))
                .toList();
        LivePoint pos = null;
        if (full.lastPosition() != null && full.tripStatus() != null
                && (full.tripStatus() == TmsTripStatus.DISPATCHED
                || full.tripStatus() == TmsTripStatus.IN_TRANSIT
                || full.tripStatus() == TmsTripStatus.ARRIVED)) {
            pos = new LivePoint(
                    roundCoord(full.lastPosition().lat()),
                    roundCoord(full.lastPosition().lng()),
                    full.lastPosition().at());
        }
        return new PublicTrackView(
                full.number(),
                full.customerReference(),
                full.status().name(),
                full.originCity(),
                full.destCity(),
                full.scheduledDeparture(),
                full.actualDeparture(),
                full.scheduledArrival(),
                full.actualArrival(),
                full.etaMinutes(),
                full.delayed(),
                pos,
                events
        );
    }

    @Transactional
    public int refreshDelays(UUID organisationId) {
        requireOrg(organisationId);
        int created = 0;
        for (TmsTripStatus status : List.of(
                TmsTripStatus.DISPATCHED, TmsTripStatus.IN_TRANSIT, TmsTripStatus.LOADING)) {
            for (TmsTrip trip : tripRepository.search(organisationId, null, status)) {
                if (maybeDelayAlert(trip)) created++;
            }
        }
        return created;
    }

    // --- helpers ---

    private void evaluateGeofences(
            TmsVehicle vehicle, UUID tripId, BigDecimal lat, BigDecimal lng, Instant at
    ) {
        List<TmsGeofence> fences = geofenceRepository
                .findByOrganisationIdAndDeletedAtIsNullAndActiveTrue(vehicle.getOrganisationId());
        for (TmsGeofence fence : fences) {
            boolean inside = distanceMeters(
                    fence.getCenterLat().doubleValue(), fence.getCenterLng().doubleValue(),
                    lat.doubleValue(), lng.doubleValue()) <= fence.getRadiusM().doubleValue();
            String last = geofenceEventRepository
                    .findFirstByGeofenceIdAndVehicleIdOrderByOccurredAtDesc(fence.getId(), vehicle.getId())
                    .map(TmsGeofenceEvent::getEventType).orElse(null);
            boolean wasInside = "ENTER".equals(last);
            if (inside && !wasInside
                    && (fence.getTriggerOn() == TmsGeofenceTrigger.ENTER
                    || fence.getTriggerOn() == TmsGeofenceTrigger.BOTH)) {
                recordGeofence(fence, vehicle, tripId, "ENTER", lat, lng, at);
            } else if (!inside && wasInside
                    && (fence.getTriggerOn() == TmsGeofenceTrigger.EXIT
                    || fence.getTriggerOn() == TmsGeofenceTrigger.BOTH)) {
                recordGeofence(fence, vehicle, tripId, "EXIT", lat, lng, at);
            }
        }
    }

    private void recordGeofence(
            TmsGeofence fence, TmsVehicle vehicle, UUID tripId,
            String type, BigDecimal lat, BigDecimal lng, Instant at
    ) {
        TmsGeofenceEvent event = new TmsGeofenceEvent();
        event.setOrganisationId(vehicle.getOrganisationId());
        event.setGeofenceId(fence.getId());
        event.setVehicleId(vehicle.getId());
        event.setTripId(tripId);
        event.setEventType(type);
        event.setLatitude(lat);
        event.setLongitude(lng);
        event.setOccurredAt(at);
        event.setMessage(vehicle.getCode() + " " + type.toLowerCase() + " " + fence.getName());
        geofenceEventRepository.save(event);

        TmsTrackingAlert alert = new TmsTrackingAlert();
        alert.setOrganisationId(vehicle.getOrganisationId());
        alert.setAlertType("ENTER".equals(type)
                ? TmsTrackingAlertType.GEOFENCE_ENTER : TmsTrackingAlertType.GEOFENCE_EXIT);
        alert.setSeverity("INFO");
        alert.setTripId(tripId);
        alert.setVehicleId(vehicle.getId());
        alert.setGeofenceId(fence.getId());
        alert.setTitle(fence.getName() + " " + type.toLowerCase());
        alert.setMessage(event.getMessage());
        alertRepository.save(alert);

        if (tripId != null) {
            appendTripEvent(tripId,
                    "ENTER".equals(type) ? TmsTripEventType.GEOFENCE_ENTER : TmsTripEventType.GEOFENCE_EXIT,
                    event.getMessage(), null);
            realtimePublisher.publishTripEvent(vehicle.getOrganisationId(), tripId, Map.of(
                    "type", type,
                    "geofence", fence.getName(),
                    "vehicleId", vehicle.getId().toString()
            ));
        }
    }

    private boolean maybeDelayAlert(TmsTrip trip) {
        if (!isDelayed(trip)) return false;
        if (alertRepository.existsByTripIdAndAlertTypeAndAcknowledgedFalse(
                trip.getId(), TmsTrackingAlertType.DELAY)) {
            return false;
        }
        TmsTrackingAlert alert = new TmsTrackingAlert();
        alert.setOrganisationId(trip.getOrganisationId());
        alert.setAlertType(TmsTrackingAlertType.DELAY);
        alert.setSeverity("WARNING");
        alert.setTripId(trip.getId());
        alert.setVehicleId(trip.getVehicleId());
        alert.setTitle("Delivery delay · " + trip.getNumber());
        alert.setMessage("Scheduled arrival passed without arrival confirmation");
        alertRepository.save(alert);
        appendTripEvent(trip.getId(), TmsTripEventType.DELAY_DETECTED, alert.getMessage(), null);
        return true;
    }

    private static boolean isDelayed(TmsTrip trip) {
        if (trip.getScheduledArrival() == null) return false;
        if (trip.getStatus() == TmsTripStatus.ARRIVED
                || trip.getStatus() == TmsTripStatus.COMPLETED
                || trip.getStatus() == TmsTripStatus.CANCELLED) {
            return trip.getActualArrival() != null
                    && trip.getActualArrival().isAfter(trip.getScheduledArrival());
        }
        return Instant.now().isAfter(trip.getScheduledArrival());
    }

    private TmsVehicle resolveVehicle(UUID organisationId, UUID vehicleId, String deviceId) {
        if (vehicleId != null) {
            TmsVehicle v = fleetService.getVehicle(vehicleId);
            if (organisationId != null && !organisationId.equals(v.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
            }
            return v;
        }
        if (deviceId == null || deviceId.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "vehicleId or deviceId required");
        }
        return vehicleRepository
                .findByGpsDeviceIdAndDeletedAtIsNullAndGpsProviderNot(deviceId.trim(), TmsGpsProvider.NONE)
                .orElseThrow(() -> new ResourceNotFoundException("No vehicle for GPS device " + deviceId));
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

    private TmsLocation loc(UUID id) {
        if (id == null) return null;
        return locationRepository.findByIdAndDeletedAtIsNull(id).orElse(null);
    }

    private static LivePoint point(TmsLocation loc) {
        if (loc == null || loc.getLatitude() == null || loc.getLongitude() == null) return null;
        return new LivePoint(loc.getLatitude(), loc.getLongitude(), null);
    }

    private static String cityOf(TmsLocation loc) {
        if (loc == null) return "";
        if (loc.getCity() != null && !loc.getCity().isBlank()) return loc.getCity();
        return loc.getName();
    }

    private static boolean isGpsReady(TmsVehicle v) {
        return v != null
                && v.getGpsProvider() != TmsGpsProvider.NONE
                && v.getGpsDeviceId() != null
                && !v.getGpsDeviceId().isBlank();
    }

    private static boolean hasGpsFix(TmsVehicle v) {
        return isGpsReady(v) && v.getGpsLastLat() != null && v.getGpsLastLng() != null;
    }

    private static boolean samePoint(TmsRoutingService.LatLng a, TmsRoutingService.LatLng b) {
        return a.lat().compareTo(b.lat()) == 0 && a.lon().compareTo(b.lon()) == 0;
    }

    private BigDecimal pathDistanceKm(List<TmsVehiclePosition> path) {
        double km = 0;
        for (int i = 1; i < path.size(); i++) {
            TmsVehiclePosition a = path.get(i - 1);
            TmsVehiclePosition b = path.get(i);
            km += geoService.haversineKm(a.getLatitude(), a.getLongitude(), b.getLatitude(), b.getLongitude());
        }
        return BigDecimal.valueOf(km).setScale(3, RoundingMode.HALF_UP);
    }

    private static boolean isPublicSafeEvent(String type) {
        return type != null && (
                type.equals(TmsTripEventType.STATUS_CHANGED)
                        || type.equals(TmsTripEventType.ASSIGNED)
                        || type.equals(TmsTripEventType.SCHEDULED)
                        || type.equals(TmsTripEventType.DEPARTED)
                        || type.equals(TmsTripEventType.ARRIVAL_CONFIRMED)
                        || type.equals(TmsTripEventType.DELIVERY_CONFIRMED)
                        || type.equals(TmsTripEventType.GEOFENCE_ENTER)
                        || type.equals(TmsTripEventType.GEOFENCE_EXIT)
                        || type.equals(TmsTripEventType.DELAY_DETECTED)
        );
    }

    private static double distanceMeters(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private static String generateToken() {
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static BigDecimal roundCoord(BigDecimal v) {
        return v == null ? null : v.setScale(3, RoundingMode.HALF_UP);
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
        }
        return name.trim();
    }

    private static String blank(String v) {
        return v == null ? "" : v.trim();
    }

    /** PRECISE ≤50m, APPROXIMATE ≤200m, UNRELIABLE >200m, UNKNOWN if missing. */
    static String fixQuality(BigDecimal accuracyM) {
        if (accuracyM == null || accuracyM.signum() <= 0) {
            return "UNKNOWN";
        }
        double m = accuracyM.doubleValue();
        if (m <= 50) return "PRECISE";
        if (m <= 200) return "APPROXIMATE";
        return "UNRELIABLE";
    }

    static String trackingStatus(boolean gpsReady, boolean hasFix, Instant lastSeenAt) {
        if (!gpsReady || !hasFix || lastSeenAt == null) {
            return "OFFLINE";
        }
        Instant now = Instant.now();
        if (lastSeenAt.isAfter(now.minus(LIVE_MAX_AGE_SECONDS, ChronoUnit.SECONDS))) {
            return "LIVE";
        }
        if (lastSeenAt.isAfter(now.minus(INTERRUPTED_MAX_AGE_SECONDS, ChronoUnit.SECONDS))) {
            return "INTERRUPTED";
        }
        return "OUTDATED";
    }

    private static int trackingRank(String status) {
        if ("LIVE".equals(status)) return 0;
        if ("INTERRUPTED".equals(status)) return 1;
        if ("OUTDATED".equals(status)) return 2;
        return 3;
    }

    @Transactional
    public void startDriverShare(UUID actorUserId, UUID driverId) {
        TmsDriver driver = resolveDriverForLive(actorUserId, driverId);
        TmsTrip trip = tripRepository.findActiveByDriverId(driver.getId()).stream()
                .findFirst()
                .orElseThrow(() -> new ApplicationException(ErrorCode.VALIDATION_FAILED,
                        "No active trip for this driver — assign a vehicle/trip first"));
        if (trip.getVehicleId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Active trip has no vehicle");
        }
        TmsVehicle vehicle = fleetService.getVehicle(trip.getVehicleId());
        enableMobileGpsIfNeeded(vehicle, driver);
        appendTripEvent(trip.getId(), TmsTripEventType.GPS_SHARE_START,
                "Driver started live location sharing (" + driver.getCode() + ")", actorUserId);
        Map<String, Object> payload = new HashMap<>();
        payload.put("vehicleId", vehicle.getId().toString());
        payload.put("tripId", trip.getId().toString());
        payload.put("trackingStatus", "LIVE");
        payload.put("event", "GPS_SHARE_START");
        realtimePublisher.publishVehiclePosition(vehicle.getOrganisationId(), payload);
        realtimePublisher.publishTripEvent(vehicle.getOrganisationId(), trip.getId(), payload);
    }

    @Transactional
    public void stopDriverShare(UUID actorUserId, UUID driverId) {
        TmsDriver driver = resolveDriverForLive(actorUserId, driverId);
        TmsTrip trip = tripRepository.findActiveByDriverId(driver.getId()).stream()
                .findFirst().orElse(null);
        if (trip == null) {
            return;
        }
        appendTripEvent(trip.getId(), TmsTripEventType.GPS_SHARE_STOP,
                "Driver stopped live location sharing (" + driver.getCode() + ")", actorUserId);
        if (trip.getVehicleId() != null) {
            TmsVehicle vehicle = fleetService.getVehicle(trip.getVehicleId());
            Map<String, Object> payload = new HashMap<>();
            payload.put("vehicleId", vehicle.getId().toString());
            payload.put("tripId", trip.getId().toString());
            payload.put("trackingStatus", "INTERRUPTED");
            payload.put("event", "GPS_SHARE_STOP");
            realtimePublisher.publishVehiclePosition(vehicle.getOrganisationId(), payload);
            realtimePublisher.publishTripEvent(vehicle.getOrganisationId(), trip.getId(), payload);
        }
    }

    /** Fresh enough to show as LIVE on manager map (WhatsApp-like). */
    public static final long LIVE_MAX_AGE_SECONDS = 45;
    /** Still recent but interrupted (tab background / brief disconnect). */
    public static final long INTERRUPTED_MAX_AGE_SECONDS = 300;

    public record LiveVehicleView(
            UUID id, String code, String plateNumber, String name,
            TmsGpsProvider gpsProvider, String gpsDeviceId,
            boolean gpsEnabled, boolean hasFix,
            BigDecimal latitude, BigDecimal longitude, Instant lastSeenAt,
            BigDecimal speedKmh, BigDecimal headingDeg,
            BigDecimal accuracyM, String fixQuality, String trackingStatus,
            TmsVehicleOpsStatus operationalStatus,
            UUID activeTripId, String tripNumber, TmsTripStatus tripStatus,
            UUID driverId, String driverCode,
            String originCity, String destCity,
            Integer etaMinutes, boolean delayed
    ) {
    }

    public record LivePoint(BigDecimal lat, BigDecimal lng, Instant at) {
    }

    public record StopView(
            UUID id, int seqNo, TmsStopType stopType, TmsStopStatus status,
            UUID locationId, String locationCode, String locationName, String city,
            BigDecimal lat, BigDecimal lng,
            Instant plannedArrival, Instant actualArrival,
            Instant plannedDeparture, Instant actualDeparture
    ) {
    }

    public record TripTrackView(
            UUID tripId, String number, TmsTripStatus status, UUID vehicleId,
            String vehicleCode, String plateNumber,
            UUID driverId, String driverCode,
            Instant scheduledDeparture, Instant actualDeparture,
            Instant scheduledArrival, Instant actualArrival,
            Integer etaMinutes, Instant etaAt, boolean delayed,
            BigDecimal plannedDistanceKm, BigDecimal actualDistanceKm,
            boolean plannedFromRoadNetwork,
            LivePoint origin, LivePoint destination,
            List<LivePoint> plannedRoute, List<StopView> stops,
            List<TmsVehiclePosition> positions
    ) {
    }

    public record ShipmentTrackView(
            UUID id, String number, String customerReference,
            TmsShipmentStatus status, String title,
            String originCity, String destCity,
            LivePoint origin, LivePoint destination,
            UUID tripId, String tripNumber, TmsTripStatus tripStatus,
            UUID vehicleId, String vehicleCode, String plateNumber, boolean gpsEnabled,
            UUID driverId, String driverCode,
            Instant scheduledDeparture, Instant actualDeparture,
            Instant scheduledArrival, Instant actualArrival,
            Integer etaMinutes, boolean delayed,
            LivePoint lastPosition,
            boolean plannedFromRoadNetwork,
            List<LivePoint> plannedRoute,
            List<TmsVehiclePosition> positions,
            List<TmsTripEvent> events
    ) {
    }

    public record DriverLiveSessionView(
            UUID driverId, String driverCode,
            UUID tripId, String tripNumber, TmsTripStatus tripStatus,
            UUID vehicleId, String vehicleCode, String plateNumber,
            String originCity, String destCity,
            LivePoint origin, LivePoint destination,
            String targetLabel, String targetKind, LivePoint target,
            String targetAddress,
            boolean sharingActive, LivePoint lastPosition
    ) {
    }

    public record IssuedToken(
            UUID id, String token, String tokenPrefix, Instant expiresAt, UUID shipmentId
    ) {
    }

    public record PublicEvent(String type, String message, Instant at) {
    }

    public record PublicTrackView(
            String shipmentNumber, String reference, String status,
            String originCity, String destCity,
            Instant scheduledDeparture, Instant actualDeparture,
            Instant scheduledArrival, Instant actualArrival,
            Integer etaMinutes, boolean delayed,
            LivePoint lastPosition, List<PublicEvent> events
    ) {
    }
}
