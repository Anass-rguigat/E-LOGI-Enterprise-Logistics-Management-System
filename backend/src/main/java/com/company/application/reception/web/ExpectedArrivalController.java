package com.company.application.reception.web;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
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
import com.company.application.reception.ExpectedArrival;
import com.company.application.reception.ExpectedArrivalService;
import com.company.application.reception.ExpectedArrivalService.LineInput;
import com.company.application.reception.ExpectedArrivalStatus;
import com.company.application.reception.web.ReceptionDtos.ExpectedArrivalCreateRequest;
import com.company.application.reception.web.ReceptionDtos.ExpectedArrivalLineRequest;
import com.company.application.reception.web.ReceptionDtos.ExpectedArrivalResponse;
import com.company.application.reception.web.ReceptionDtos.ExpectedArrivalUpdateRequest;

@RestController
@RequestMapping("/api/v1/expected-arrivals")
public class ExpectedArrivalController {

    private final ExpectedArrivalService expectedArrivalService;

    public ExpectedArrivalController(ExpectedArrivalService expectedArrivalService) {
        this.expectedArrivalService = expectedArrivalService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_READ + "')")
    @Transactional(readOnly = true)
    public List<ExpectedArrivalResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) ExpectedArrivalStatus status
    ) {
        return expectedArrivalService.search(q, warehouseId, status).stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_READ + "')")
    @Transactional(readOnly = true)
    public ExpectedArrivalResponse get(@PathVariable UUID id) {
        return toResponse(expectedArrivalService.get(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ExpectedArrivalResponse create(@Valid @RequestBody ExpectedArrivalCreateRequest request) {
        List<LineInput> lines = request.lines() == null ? List.of() : request.lines().stream()
                .map(l -> new LineInput(l.productId(), l.qtyExpected(), l.lotHint(), l.notes()))
                .toList();
        ExpectedArrival created = expectedArrivalService.create(
                request.warehouseId(),
                request.sourceType(),
                request.fromWarehouseId(),
                request.expectedAt(),
                request.carrierRef(),
                request.externalRef(),
                request.dockHint(),
                request.zoneId(),
                request.notes(),
                lines
        );
        return toResponse(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ExpectedArrivalResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody ExpectedArrivalUpdateRequest request
    ) {
        expectedArrivalService.update(
                id,
                request.expectedAt(),
                request.carrierRef(),
                request.externalRef(),
                request.dockHint(),
                request.zoneId(),
                request.notes()
        );
        return toResponse(expectedArrivalService.get(id));
    }

    @PostMapping("/{id}/lines")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CREATE + "')")
    public ExpectedArrivalResponse addLine(
            @PathVariable UUID id,
            @Valid @RequestBody ExpectedArrivalLineRequest request
    ) {
        expectedArrivalService.addLine(
                id, request.productId(), request.qtyExpected(), request.lotHint(), request.notes());
        return toResponse(expectedArrivalService.get(id));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('" + Permissions.RECEPTION_CANCEL + "')")
    public ExpectedArrivalResponse cancel(@PathVariable UUID id) {
        expectedArrivalService.cancel(id);
        return toResponse(expectedArrivalService.get(id));
    }

    private ExpectedArrivalResponse toResponse(ExpectedArrival arrival) {
        return ExpectedArrivalResponse.from(arrival, expectedArrivalService.listLines(arrival.getId()));
    }
}
