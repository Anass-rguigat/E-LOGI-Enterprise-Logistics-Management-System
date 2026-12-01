package com.company.application.count.web;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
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
import com.company.application.count.InventoryCount;
import com.company.application.count.InventoryCountScope;
import com.company.application.count.InventoryCountService;
import com.company.application.count.InventoryCountStatus;
import com.company.application.count.web.InventoryCountDtos.AssignRequest;
import com.company.application.count.web.InventoryCountDtos.AssignmentResponse;
import com.company.application.count.web.InventoryCountDtos.CancelRequest;
import com.company.application.count.web.InventoryCountDtos.CountLineRequest;
import com.company.application.count.web.InventoryCountDtos.CountResponse;
import com.company.application.count.web.InventoryCountDtos.CreateRequest;
import com.company.application.count.web.InventoryCountDtos.GenerateLinesRequest;
import com.company.application.count.web.InventoryCountDtos.LineResponse;
import com.company.application.count.web.InventoryCountDtos.ManualLineRequest;
import com.company.application.count.web.InventoryCountDtos.UpdateRequest;
import com.company.application.inventory.web.InventoryResponses.MovementResponse;

@RestController
@RequestMapping("/api/v1/inventory-counts")
public class InventoryCountController {

    private final InventoryCountService countService;

    public InventoryCountController(InventoryCountService countService) {
        this.countService = countService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_READ + "')")
    @Transactional(readOnly = true)
    public List<CountResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) InventoryCountStatus status,
            @RequestParam(required = false) InventoryCountScope countScope
    ) {
        return countService.search(q, warehouseId, status, countScope).stream()
                .map(this::toListResponse)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_READ + "')")
    @Transactional(readOnly = true)
    public CountResponse get(@PathVariable UUID id) {
        return toDetailResponse(countService.get(id));
    }

    @GetMapping("/{id}/movements")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> ledger(@PathVariable UUID id) {
        return countService.listLedger(id).stream().map(MovementResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public CountResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateRequest request
    ) {
        InventoryCount created = countService.create(
                request.warehouseId(),
                request.countScope(),
                request.countMode(),
                Boolean.TRUE.equals(request.blindCount()),
                request.scopeZoneId(),
                request.notes(),
                principal == null ? null : principal.getUser().getId()
        );
        return toDetailResponse(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public CountResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateRequest request) {
        countService.updateHeader(id, request.notes(), request.blindCount(), request.scopeZoneId());
        return toDetailResponse(countService.get(id));
    }

    @PostMapping("/{id}/generate-lines")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public CountResponse generateLines(
            @PathVariable UUID id,
            @RequestBody(required = false) GenerateLinesRequest request
    ) {
        GenerateLinesRequest body = request == null
                ? new GenerateLinesRequest(null, null)
                : request;
        countService.generateLines(id, body.productIds(), body.locationIds());
        return toDetailResponse(countService.get(id));
    }

    @PostMapping("/{id}/lines")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public LineResponse addManualLine(
            @PathVariable UUID id,
            @Valid @RequestBody ManualLineRequest request
    ) {
        InventoryCount count = countService.get(id);
        boolean hide = shouldHideSystem(count);
        return LineResponse.from(
                countService.addManualLine(
                        id, request.productId(), request.locationId(), request.lotId(), request.systemQty()),
                hide
        );
    }

    @PutMapping("/{id}/lines/{lineId}")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public LineResponse updateCountedQty(
            @PathVariable UUID id,
            @PathVariable UUID lineId,
            @Valid @RequestBody CountLineRequest request
    ) {
        InventoryCount count = countService.get(id);
        boolean hide = shouldHideSystem(count);
        return LineResponse.from(
                countService.upsertLineCountedQty(
                        id,
                        lineId,
                        request.countedQty(),
                        request.serialCodes(),
                        request.notes(),
                        request.countedByEmployeeId()),
                hide
        );
    }

    @PostMapping("/{id}/assignments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public AssignmentResponse assign(
            @PathVariable UUID id,
            @Valid @RequestBody AssignRequest request
    ) {
        return AssignmentResponse.from(countService.assign(
                id, request.employeeId(), request.role(), request.locationId(), request.zoneId()));
    }

    @DeleteMapping("/{id}/assignments/{assignmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CREATE + "')")
    public void removeAssignment(@PathVariable UUID id, @PathVariable UUID assignmentId) {
        countService.removeAssignment(id, assignmentId);
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_VALIDATE + "')")
    public CountResponse validate(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return toDetailResponse(countService.validate(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_APPROVE + "')")
    public CountResponse approve(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return toDetailResponse(countService.approve(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/post")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_POST + "')")
    public CountResponse post(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return toDetailResponse(countService.post(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.COUNT_CANCEL + "')")
    public CountResponse cancel(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody(required = false) CancelRequest request
    ) {
        String reason = request == null ? null : request.reason();
        return toDetailResponse(countService.cancel(
                id, reason, principal == null ? null : principal.getUser().getId()));
    }

    private CountResponse toListResponse(InventoryCount count) {
        return CountResponse.from(count, List.of(), List.of());
    }

    private CountResponse toDetailResponse(InventoryCount count) {
        boolean hide = shouldHideSystem(count);
        List<LineResponse> lines = countService.listLines(count.getId()).stream()
                .map(l -> LineResponse.from(l, hide))
                .toList();
        List<AssignmentResponse> assignments = countService.listAssignments(count.getId()).stream()
                .map(AssignmentResponse::from)
                .toList();
        return CountResponse.from(count, lines, assignments);
    }

    /**
     * Blind counts hide system/variance from counters until VALIDATED.
     * Approvers/validators still see system qty.
     */
    private boolean shouldHideSystem(InventoryCount count) {
        if (!count.isBlindCount()) {
            return false;
        }
        if (count.getStatus() != InventoryCountStatus.DRAFT) {
            return false;
        }
        return !hasAnyAuthority(Permissions.COUNT_APPROVE, Permissions.COUNT_VALIDATE);
    }

    private static boolean hasAnyAuthority(String... codes) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            return false;
        }
        for (String code : codes) {
            for (GrantedAuthority ga : auth.getAuthorities()) {
                if (code.equals(ga.getAuthority())) {
                    return true;
                }
            }
        }
        return false;
    }
}
