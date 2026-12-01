package com.company.application.reception.web;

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
import com.company.application.inventory.StockMovement;
import com.company.application.inventory.web.InventoryResponses.MovementResponse;
import com.company.application.reception.Reception;
import com.company.application.reception.ReceptionService;
import com.company.application.reception.ReceptionService.LineUpsert;
import com.company.application.reception.ReceptionSourceType;
import com.company.application.reception.ReceptionStatus;
import com.company.application.reception.web.ReceptionDtos.CancelRequest;
import com.company.application.reception.web.ReceptionDtos.ReceptionCreateRequest;
import com.company.application.reception.web.ReceptionDtos.ReceptionDocumentRequest;
import com.company.application.reception.web.ReceptionDtos.ReceptionLineRequest;
import com.company.application.reception.web.ReceptionDtos.ReceptionResponse;
import com.company.application.reception.web.ReceptionDtos.ReceptionUpdateRequest;

@RestController
@RequestMapping("/api/v1/receptions")
public class ReceptionController {

    private final ReceptionService receptionService;

    public ReceptionController(ReceptionService receptionService) {
        this.receptionService = receptionService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_READ + "')")
    @Transactional(readOnly = true)
    public List<ReceptionResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) ReceptionStatus status
    ) {
        return receptionService.search(q, warehouseId, status).stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_READ + "')")
    @Transactional(readOnly = true)
    public ReceptionResponse get(@PathVariable UUID id) {
        return toResponse(receptionService.get(id));
    }

    @GetMapping("/{id}/movements")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> movements(@PathVariable UUID id) {
        return receptionService.listMovements(id).stream().map(MovementResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ReceptionResponse create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ReceptionCreateRequest request
    ) {
        UUID actor = principal == null ? null : principal.getUser().getId();
        Reception created;
        if (request.expectedArrivalId() != null) {
            created = receptionService.createFromExpectedArrival(
                    request.expectedArrivalId(), request.defaultLocationId(), actor);
        } else {
            created = receptionService.createBlank(
                    request.warehouseId(),
                    request.sourceType() == null ? ReceptionSourceType.EXTERNAL : request.sourceType(),
                    request.fromWarehouseId(),
                    request.externalRef(),
                    request.carrierRef(),
                    request.notes(),
                    actor
            );
        }
        return toResponse(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ReceptionResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody ReceptionUpdateRequest request
    ) {
        receptionService.updateHeader(id, request.externalRef(), request.carrierRef(), request.notes());
        return toResponse(receptionService.get(id));
    }

    @PostMapping("/{id}/lines")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ReceptionResponse upsertLine(
            @PathVariable UUID id,
            @Valid @RequestBody ReceptionLineRequest request
    ) {
        receptionService.upsertLine(id, new LineUpsert(
                request.lineId(),
                request.productId(),
                request.locationId(),
                request.damagedLocationId(),
                request.qtyExpected(),
                request.qtyReceived(),
                request.qtyRejected(),
                request.qtyDamaged(),
                request.rejectReason(),
                request.lotCode(),
                request.manufacturedOn(),
                request.expiresOn(),
                request.serialCodes(),
                request.notes()
        ));
        return toResponse(receptionService.get(id));
    }

    @DeleteMapping("/{id}/lines/{lineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public void deleteLine(@PathVariable UUID id, @PathVariable UUID lineId) {
        receptionService.deleteLine(id, lineId);
    }

    @PostMapping("/{id}/documents")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ReceptionResponse addDocument(
            @PathVariable UUID id,
            @Valid @RequestBody ReceptionDocumentRequest request
    ) {
        receptionService.addDocument(
                id, request.label(), request.fileId(), request.externalUrl(), request.notes());
        return toResponse(receptionService.get(id));
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_VALIDATE + "')")
    public ReceptionResponse validate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        receptionService.validate(id, principal == null ? null : principal.getUser().getId());
        return toResponse(receptionService.get(id));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_APPROVE + "')")
    public ReceptionResponse approve(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        receptionService.approve(id, principal == null ? null : principal.getUser().getId());
        return toResponse(receptionService.get(id));
    }

    @PostMapping("/{id}/post")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_POST + "')")
    public ReceptionResponse post(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        receptionService.post(id, principal == null ? null : principal.getUser().getId());
        return toResponse(receptionService.get(id));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CANCEL + "')")
    public ReceptionResponse cancel(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody(required = false) CancelRequest request
    ) {
        receptionService.cancel(
                id,
                request == null ? null : request.reason(),
                principal == null ? null : principal.getUser().getId()
        );
        return toResponse(receptionService.get(id));
    }

    private ReceptionResponse toResponse(Reception reception) {
        return ReceptionResponse.from(
                reception,
                receptionService.listLines(reception.getId()),
                receptionService.listDocuments(reception.getId()),
                receptionService.listDiscrepancies(reception.getId())
        );
    }
}
