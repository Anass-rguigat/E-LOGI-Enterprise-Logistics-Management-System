package com.company.application.tms.web;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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
import com.company.application.tms.TmsTrackingService;
import com.company.application.tms.web.TmsDtos.CreateGeofenceRequest;
import com.company.application.tms.web.TmsDtos.DriverLiveIngestRequest;
import com.company.application.tms.web.TmsDtos.DriverLiveSessionResponse;
import com.company.application.tms.web.TmsDtos.DriverShareRequest;
import com.company.application.tms.web.TmsDtos.GeofenceEventResponse;
import com.company.application.tms.web.TmsDtos.GeofenceResponse;
import com.company.application.tms.web.TmsDtos.IssuePublicTokenRequest;
import com.company.application.tms.web.TmsDtos.IssuedPublicTokenResponse;
import com.company.application.tms.web.TmsDtos.LiveVehicleResponse;
import com.company.application.tms.web.TmsDtos.PositionIngestRequest;
import com.company.application.tms.web.TmsDtos.ShipmentResponse;
import com.company.application.tms.web.TmsDtos.ShipmentTrackResponse;
import com.company.application.tms.web.TmsDtos.TrackingAlertResponse;
import com.company.application.tms.web.TmsDtos.TripTrackResponse;
import com.company.application.tms.web.TmsDtos.UpdateGeofenceRequest;
import com.company.application.tms.web.TmsDtos.VehiclePositionResponse;

@RestController
@RequestMapping("/api/v1/tms/tracking")
public class TmsTrackingController {

    private final TmsTrackingService trackingService;

    public TmsTrackingController(TmsTrackingService trackingService) {
        this.trackingService = trackingService;
    }

    private static UUID actor(AuthenticatedUser principal) {
        return principal == null ? null : principal.getUser().getId();
    }

    @GetMapping("/vehicles/live")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<LiveVehicleResponse> liveVehicles(@RequestParam UUID organisationId) {
        return trackingService.liveVehicles(organisationId).stream()
                .map(LiveVehicleResponse::from).toList();
    }

    @GetMapping("/vehicles/{id}/positions")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<VehiclePositionResponse> positions(
            @PathVariable UUID id, @RequestParam(required = false) Instant from
    ) {
        return trackingService.positionHistory(id, from).stream()
                .map(VehiclePositionResponse::from).toList();
    }

    @GetMapping("/trips/{tripId}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public TripTrackResponse tripTrack(@PathVariable UUID tripId) {
        return TripTrackResponse.from(trackingService.tripTrack(tripId));
    }

    @PostMapping("/ingest")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public VehiclePositionResponse ingest(@Valid @RequestBody PositionIngestRequest body) {
        return VehiclePositionResponse.from(trackingService.ingest(
                body.organisationId(), body.vehicleId(), body.deviceId(),
                body.latitude(), body.longitude(), body.speedKmh(), body.headingDeg(),
                body.accuracyM(), body.recordedAt(), body.source(), body.tripId(), body.rawPayload()));
    }

    /** Active trip + last fix for the assigned driver (Uber-style live session). */
    @GetMapping("/driver/session")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public DriverLiveSessionResponse driverSession(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) UUID driverId
    ) {
        return DriverLiveSessionResponse.from(
                trackingService.driverLiveSession(actor(principal), driverId));
    }

    /** Driver phone GPS → vehicle live position on dispatch map. */
    @PostMapping("/driver/live")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    public VehiclePositionResponse driverLive(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody DriverLiveIngestRequest body
    ) {
        return VehiclePositionResponse.from(trackingService.ingestDriverLive(
                actor(principal),
                body.driverId(),
                body.latitude(),
                body.longitude(),
                body.speedKmh(),
                body.headingDeg(),
                body.accuracyM(),
                body.recordedAt()));
    }

    @PostMapping("/driver/share/start")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    public void startDriverShare(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody DriverShareRequest body
    ) {
        trackingService.startDriverShare(actor(principal), body.driverId());
    }

    @PostMapping("/driver/share/stop")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    public void stopDriverShare(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody DriverShareRequest body
    ) {
        trackingService.stopDriverShare(actor(principal), body.driverId());
    }

    @GetMapping("/geofences")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<GeofenceResponse> listGeofences(@RequestParam UUID organisationId) {
        return trackingService.listGeofences(organisationId).stream().map(GeofenceResponse::from).toList();
    }

    @PostMapping("/geofences")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public GeofenceResponse createGeofence(@Valid @RequestBody CreateGeofenceRequest body) {
        return GeofenceResponse.from(trackingService.createGeofence(
                body.organisationId(), body.name(), body.locationId(),
                body.centerLat(), body.centerLng(), body.radiusM(),
                body.triggerOn(), body.notes()));
    }

    @PutMapping("/geofences/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public GeofenceResponse updateGeofence(
            @PathVariable UUID id, @Valid @RequestBody UpdateGeofenceRequest body
    ) {
        return GeofenceResponse.from(trackingService.updateGeofence(
                id, body.name(), body.centerLat(), body.centerLng(),
                body.radiusM(), body.triggerOn(), body.active(), body.notes()));
    }

    @DeleteMapping("/geofences/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_FLEET_MANAGE + "')")
    public void deleteGeofence(@PathVariable UUID id) {
        trackingService.deleteGeofence(id);
    }

    @GetMapping("/geofence-events")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<GeofenceEventResponse> geofenceEvents(@RequestParam UUID organisationId) {
        return trackingService.listGeofenceEvents(organisationId).stream()
                .map(GeofenceEventResponse::from).toList();
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<TrackingAlertResponse> alerts(
            @RequestParam UUID organisationId,
            @RequestParam(required = false, defaultValue = "false") boolean openOnly
    ) {
        return trackingService.listAlerts(organisationId, openOnly).stream()
                .map(TrackingAlertResponse::from).toList();
    }

    @PostMapping("/alerts/{id}/ack")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public TrackingAlertResponse ackAlert(@PathVariable UUID id) {
        return TrackingAlertResponse.from(trackingService.acknowledgeAlert(id));
    }

    @GetMapping("/lookup")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<ShipmentResponse> lookup(
            @RequestParam UUID organisationId, @RequestParam String q
    ) {
        return trackingService.lookupShipments(organisationId, q).stream()
                .map(ShipmentResponse::from).toList();
    }

    @GetMapping("/shipments/{id}/timeline")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public ShipmentTrackResponse shipmentTimeline(@PathVariable UUID id) {
        return ShipmentTrackResponse.from(trackingService.shipmentTimeline(id));
    }

    @PostMapping("/shipments/{id}/public-token")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public IssuedPublicTokenResponse issueToken(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) IssuePublicTokenRequest body
    ) {
        Instant expires = body == null ? null : body.expiresAt();
        return IssuedPublicTokenResponse.from(
                trackingService.issuePublicToken(id, actor(principal), expires));
    }

    @DeleteMapping("/public-tokens/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public void revokeToken(@PathVariable UUID id) {
        trackingService.revokePublicToken(id);
    }

    @PostMapping("/delays/refresh")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public DelayRefreshResponse refreshDelays(@RequestParam UUID organisationId) {
        return new DelayRefreshResponse(trackingService.refreshDelays(organisationId));
    }

    public record DelayRefreshResponse(int created) {
    }
}
