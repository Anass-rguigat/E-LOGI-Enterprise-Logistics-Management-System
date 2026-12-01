package com.company.application.movement.web;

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
import com.company.application.inventory.web.InventoryResponses.MovementResponse;
import com.company.application.movement.WarehouseMovement;
import com.company.application.movement.WarehouseMovementService;
import com.company.application.movement.WarehouseMovementService.LineUpsert;
import com.company.application.movement.WarehouseMovementStatus;
import com.company.application.movement.WarehouseMovementType;
import com.company.application.movement.web.WarehouseMovementDtos.CancelRequest;
import com.company.application.movement.web.WarehouseMovementDtos.CreateRequest;
import com.company.application.movement.web.WarehouseMovementDtos.LineRequest;
import com.company.application.movement.web.WarehouseMovementDtos.UpdateRequest;

@RestController
@RequestMapping("/api/v1/warehouse-movements")
public class WarehouseMovementController {

    private final WarehouseMovementService movementService;

    public WarehouseMovementController(WarehouseMovementService movementService) {
        this.movementService = movementService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_READ + "')")
    @Transactional(readOnly = true)
    public List<WarehouseMovementDtos.MovementResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) WarehouseMovementStatus status,
            @RequestParam(required = false) WarehouseMovementType movementType
    ) {
        return movementService.search(q, warehouseId, status, movementType).stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_READ + "')")
    @Transactional(readOnly = true)
    public WarehouseMovementDtos.MovementResponse get(@PathVariable UUID id) {
        return toResponse(movementService.get(id));
    }

    @GetMapping("/{id}/movements")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> ledger(@PathVariable UUID id) {
        return movementService.listLedger(id).stream().map(MovementResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_CREATE + "')")
    public WarehouseMovementDtos.MovementResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateRequest request
    ) {
        WarehouseMovement created = movementService.create(
                request.movementType(),
                request.fromWarehouseId(),
                request.toWarehouseId(),
                request.reason(),
                request.reference(),
                request.notes(),
                principal == null ? null : principal.getUser().getId()
        );
        return toResponse(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_CREATE + "')")
    public WarehouseMovementDtos.MovementResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRequest request
    ) {
        movementService.updateHeader(id, request.reason(), request.reference(), request.notes());
        return toResponse(movementService.get(id));
    }

    @PostMapping("/{id}/lines")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_CREATE + "')")
    public WarehouseMovementDtos.MovementResponse upsertLine(
            @PathVariable UUID id,
            @Valid @RequestBody LineRequest request
    ) {
        movementService.upsertLine(id, new LineUpsert(
                request.lineId(),
                request.productId(),
                request.lotId(),
                request.fromLocationId(),
                request.toLocationId(),
                request.qty(),
                request.serialCodes(),
                request.notes()
        ));
        return toResponse(movementService.get(id));
    }

    @DeleteMapping("/{id}/lines/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_CREATE + "')")
    public void deleteLine(@PathVariable UUID id, @PathVariable UUID lineId) {
        movementService.deleteLine(id, lineId);
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_VALIDATE + "')")
    public WarehouseMovementDtos.MovementResponse validate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        movementService.validate(id, principal == null ? null : principal.getUser().getId());
        return toResponse(movementService.get(id));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_APPROVE + "')")
    public WarehouseMovementDtos.MovementResponse approve(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        movementService.approve(id, principal == null ? null : principal.getUser().getId());
        return toResponse(movementService.get(id));
    }

    @PostMapping("/{id}/post")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_POST + "')")
    public WarehouseMovementDtos.MovementResponse post(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        movementService.post(id, principal == null ? null : principal.getUser().getId());
        return toResponse(movementService.get(id));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.WH_MOVE_CANCEL + "')")
    public WarehouseMovementDtos.MovementResponse cancel(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody(required = false) CancelRequest request
    ) {
        movementService.cancel(
                id,
                request == null ? null : request.reason(),
                principal == null ? null : principal.getUser().getId()
        );
        return toResponse(movementService.get(id));
    }

    private WarehouseMovementDtos.MovementResponse toResponse(WarehouseMovement movement) {
        return WarehouseMovementDtos.MovementResponse.from(
                movement, movementService.listLines(movement.getId()));
    }
}
