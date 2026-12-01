package com.company.application.tms.web;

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

import com.company.application.authorization.Permissions;
import com.company.application.authentication.AuthenticatedUser;
import com.company.application.tms.TmsLoadingPlanStatus;
import com.company.application.tms.TmsLoadingService;
import com.company.application.tms.TmsReturnGoodsStatus;
import com.company.application.tms.web.TmsDtos.AddLoadingLineRequest;
import com.company.application.tms.web.TmsDtos.AdvanceReturnGoodsRequest;
import com.company.application.tms.web.TmsDtos.CreateLoadingDiscrepancyRequest;
import com.company.application.tms.web.TmsDtos.CreateLoadingPlanRequest;
import com.company.application.tms.web.TmsDtos.CreateReturnGoodsRequest;
import com.company.application.tms.web.TmsDtos.LoadingDiscrepancyResponse;
import com.company.application.tms.web.TmsDtos.LoadingLineResponse;
import com.company.application.tms.web.TmsDtos.LoadingPlanResponse;
import com.company.application.tms.web.TmsDtos.LoadingScanRequest;
import com.company.application.tms.web.TmsDtos.LoadingScanResponse;
import com.company.application.tms.web.TmsDtos.ReorderLoadingLinesRequest;
import com.company.application.tms.web.TmsDtos.ResolveLoadingDiscrepancyRequest;
import com.company.application.tms.web.TmsDtos.ReturnGoodsResponse;
import com.company.application.tms.web.TmsDtos.UnloadConfirmationRequest;
import com.company.application.tms.web.TmsDtos.UnloadConfirmationResponse;
import com.company.application.tms.web.TmsDtos.UpdateLoadingLineRequest;
import com.company.application.tms.web.TmsDtos.UpdateLoadingPlanRequest;
import com.company.application.tms.web.TmsDtos.ValidateLoadingRequest;

@RestController
@RequestMapping("/api/v1/tms/loading")
public class TmsLoadingController {

    private final TmsLoadingService loadingService;

    public TmsLoadingController(TmsLoadingService loadingService) {
        this.loadingService = loadingService;
    }

    private static UUID actor(AuthenticatedUser principal) {
        return principal == null ? null : principal.getUser().getId();
    }

    @GetMapping("/plans")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<LoadingPlanResponse> listPlans(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID vehicleId,
            @RequestParam(required = false) TmsLoadingPlanStatus status,
            @RequestParam(required = false) String q
    ) {
        return loadingService.listPlans(organisationId, tripId, vehicleId, status, q).stream()
                .map(LoadingPlanResponse::from).toList();
    }

    @GetMapping("/plans/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public LoadingPlanResponse getPlan(@PathVariable UUID id) {
        return LoadingPlanResponse.from(loadingService.getPlan(id));
    }

    @PostMapping("/plans")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse createPlan(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateLoadingPlanRequest body
    ) {
        return LoadingPlanResponse.from(loadingService.createPlanFromTrip(
                body.organisationId(), body.tripId(), body.priority(),
                body.zoneCode(), body.zoneName(), body.assignedToUserId(), body.assignedToName(),
                body.plannedStartAt(), body.plannedEndAt(), body.notes(), actor(principal)));
    }

    @PutMapping("/plans/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse updatePlan(
            @PathVariable UUID id, @Valid @RequestBody UpdateLoadingPlanRequest body
    ) {
        return LoadingPlanResponse.from(loadingService.updatePlan(
                id, body.priority(), body.zoneCode(), body.zoneName(),
                body.assignedToUserId(), body.assignedToName(),
                body.plannedStartAt(), body.plannedEndAt(), body.notes()));
    }

    @PostMapping("/plans/{id}/start")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse start(
            @PathVariable UUID id, @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return LoadingPlanResponse.from(loadingService.startLoading(id, actor(principal)));
    }

    @PostMapping("/plans/{id}/validate")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse validate(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) ValidateLoadingRequest body
    ) {
        boolean allow = body != null && Boolean.TRUE.equals(body.allowShortages());
        return LoadingPlanResponse.from(loadingService.validate(id, allow, actor(principal)));
    }

    @PostMapping("/plans/{id}/authorize")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse authorize(
            @PathVariable UUID id, @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return LoadingPlanResponse.from(loadingService.authorize(id, actor(principal)));
    }

    @PostMapping("/plans/{id}/depart")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse depart(
            @PathVariable UUID id, @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return LoadingPlanResponse.from(loadingService.depart(id, actor(principal)));
    }

    @PostMapping("/plans/{id}/arrive")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingPlanResponse arrive(
            @PathVariable UUID id, @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return LoadingPlanResponse.from(loadingService.confirmArrival(id, actor(principal)));
    }

    @PostMapping("/plans/{id}/unload")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public UnloadConfirmationResponse unload(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) UnloadConfirmationRequest body
    ) {
        UnloadConfirmationRequest b = body == null
                ? new UnloadConfirmationRequest(null, null, null, null)
                : body;
        return UnloadConfirmationResponse.from(loadingService.confirmUnload(
                id, b.shipmentId(), b.unloadedPackages(), b.unloadedPallets(), b.notes(), actor(principal)));
    }

    @DeleteMapping("/plans/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public void cancel(
            @PathVariable UUID id, @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        loadingService.cancelPlan(id, actor(principal));
    }

    @GetMapping("/plans/{id}/lines")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<LoadingLineResponse> listLines(@PathVariable UUID id) {
        return loadingService.listLines(id).stream().map(LoadingLineResponse::from).toList();
    }

    @PostMapping("/plans/{id}/lines")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingLineResponse addLine(
            @PathVariable UUID id, @Valid @RequestBody AddLoadingLineRequest body
    ) {
        return LoadingLineResponse.from(loadingService.addLine(
                id, body.shipmentId(), body.loadSequence(), body.loadPriority()));
    }

    @PutMapping("/lines/{lineId}")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingLineResponse updateLine(
            @PathVariable UUID lineId, @Valid @RequestBody UpdateLoadingLineRequest body
    ) {
        return LoadingLineResponse.from(loadingService.updateLine(
                lineId, body.loadSequence(), body.loadPriority(), body.lineStatus(),
                body.loadedPackages(), body.loadedPallets(), body.loadedWeightKg(),
                body.loadedVolumeM3(), body.notes()));
    }

    @PostMapping("/plans/{id}/lines/reorder")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public List<LoadingLineResponse> reorder(
            @PathVariable UUID id, @Valid @RequestBody ReorderLoadingLinesRequest body
    ) {
        return loadingService.reorderLines(id, body.lineIds()).stream()
                .map(LoadingLineResponse::from).toList();
    }

    @PostMapping("/plans/{id}/lines/{lineId}/confirm")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingLineResponse confirmLine(@PathVariable UUID id, @PathVariable UUID lineId) {
        return LoadingLineResponse.from(loadingService.confirmLine(id, lineId));
    }

    @DeleteMapping("/lines/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public void removeLine(@PathVariable UUID lineId) {
        loadingService.removeLine(lineId);
    }

    @GetMapping("/plans/{id}/scans")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<LoadingScanResponse> listScans(@PathVariable UUID id) {
        return loadingService.listScans(id).stream().map(LoadingScanResponse::from).toList();
    }

    @PostMapping("/plans/{id}/scan")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingScanResponse scan(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody LoadingScanRequest body
    ) {
        return LoadingScanResponse.from(loadingService.scan(
                id, body.barcode(), body.quantity(), actor(principal)));
    }

    @GetMapping("/plans/{id}/discrepancies")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<LoadingDiscrepancyResponse> listDiscrepancies(@PathVariable UUID id) {
        return loadingService.listDiscrepancies(id).stream().map(LoadingDiscrepancyResponse::from).toList();
    }

    @PostMapping("/plans/{id}/discrepancies")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingDiscrepancyResponse createDiscrepancy(
            @PathVariable UUID id, @Valid @RequestBody CreateLoadingDiscrepancyRequest body
    ) {
        return LoadingDiscrepancyResponse.from(loadingService.createDiscrepancy(
                id, body.lineId(), body.discrepancyType(),
                body.expectedQty(), body.actualQty(), body.description()));
    }

    @PostMapping("/discrepancies/{discId}/resolve")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public LoadingDiscrepancyResponse resolveDiscrepancy(
            @PathVariable UUID discId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ResolveLoadingDiscrepancyRequest body
    ) {
        return LoadingDiscrepancyResponse.from(loadingService.resolveDiscrepancy(
                discId, body.status(), body.resolutionNotes(), actor(principal)));
    }

    @GetMapping("/unloads")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<UnloadConfirmationResponse> listUnloads(@RequestParam UUID tripId) {
        return loadingService.listUnloads(tripId).stream().map(UnloadConfirmationResponse::from).toList();
    }

    @GetMapping("/returns")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "') or hasAuthority('" + Permissions.TMS_READ + "')")
    @Transactional(readOnly = true)
    public List<ReturnGoodsResponse> listReturns(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) TmsReturnGoodsStatus status
    ) {
        return loadingService.listReturns(organisationId, tripId, status).stream()
                .map(ReturnGoodsResponse::from).toList();
    }

    @PostMapping("/returns")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public ReturnGoodsResponse createReturn(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateReturnGoodsRequest body
    ) {
        return ReturnGoodsResponse.from(loadingService.reportReturn(
                body.organisationId(), body.tripId(), body.planId(), body.shipmentId(),
                body.reason(), body.quantity(), body.notes(), actor(principal)));
    }

    @PostMapping("/returns/{id}/advance")
    @PreAuthorize("hasAuthority('" + Permissions.TMS_DISPATCH + "')")
    public ReturnGoodsResponse advanceReturn(
            @PathVariable UUID id, @Valid @RequestBody AdvanceReturnGoodsRequest body
    ) {
        return ReturnGoodsResponse.from(loadingService.advanceReturn(id, body.status()));
    }
}
