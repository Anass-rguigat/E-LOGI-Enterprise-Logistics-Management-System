package com.company.application.inventory.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.inventory.AllocationStrategy;
import com.company.application.inventory.InventoryCommands.AllocateCommand;
import com.company.application.inventory.InventoryCommands.AllocationLine;
import com.company.application.inventory.InventoryCommands.AdjustCommand;
import com.company.application.inventory.InventoryCommands.BlockCommand;
import com.company.application.inventory.InventoryCommands.MoveCommand;
import com.company.application.inventory.InventoryCommands.ReceiveCommand;
import com.company.application.inventory.InventoryCommands.ReserveCommand;
import com.company.application.inventory.InventoryCommands.ValuationLine;
import com.company.application.inventory.InventoryService;
import com.company.application.inventory.StockAlertType;
import com.company.application.inventory.StockLotStatus;
import com.company.application.inventory.StockMovementType;
import com.company.application.inventory.StockSerialStatus;
import com.company.application.inventory.web.InventoryRequests.AdjustRequest;
import com.company.application.inventory.web.InventoryRequests.AllocateRequest;
import com.company.application.inventory.web.InventoryRequests.BlockRequest;
import com.company.application.inventory.web.InventoryRequests.MoveRequest;
import com.company.application.inventory.web.InventoryRequests.ReceiveRequest;
import com.company.application.inventory.web.InventoryRequests.ReserveRequest;
import com.company.application.inventory.web.InventoryRequests.UnblockRequest;
import com.company.application.inventory.web.InventoryResponses.AlertResponse;
import com.company.application.inventory.web.InventoryResponses.AllocationResponse;
import com.company.application.inventory.web.InventoryResponses.BalanceResponse;
import com.company.application.inventory.web.InventoryResponses.LotResponse;
import com.company.application.inventory.web.InventoryResponses.MovementResponse;
import com.company.application.inventory.web.InventoryResponses.ReservationResponse;
import com.company.application.inventory.web.InventoryResponses.SerialResponse;
import com.company.application.inventory.web.InventoryResponses.ValuationResponse;
import com.company.application.authentication.AuthenticatedUser;

@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping("/balances")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<BalanceResponse> balances(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID locationId,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) UUID lotId
    ) {
        return inventoryService.listBalances(warehouseId, locationId, productId, lotId).stream()
                .map(BalanceResponse::from)
                .toList();
    }

    @GetMapping("/lots")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<LotResponse> lots(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) StockLotStatus status
    ) {
        return inventoryService.listLots(q, productId, status).stream().map(LotResponse::from).toList();
    }

    @GetMapping("/serials")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<SerialResponse> serials(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) StockSerialStatus status,
            @RequestParam(required = false) UUID locationId
    ) {
        return inventoryService.listSerials(q, productId, status, locationId).stream()
                .map(SerialResponse::from)
                .toList();
    }

    @GetMapping("/movements")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> movements(
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) UUID lotId,
            @RequestParam(required = false) UUID serialId,
            @RequestParam(required = false) UUID fromLocationId,
            @RequestParam(required = false) UUID toLocationId,
            @RequestParam(required = false) String documentType,
            @RequestParam(required = false) UUID documentId,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) StockMovementType movementType,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) String q
    ) {
        return inventoryService.listMovements(
                        warehouseId, productId, lotId, serialId, fromLocationId, toLocationId,
                        documentType, documentId, employeeId, movementType, from, to, q)
                .stream()
                .map(MovementResponse::from)
                .toList();
    }

    @GetMapping("/trace/product/{productId}")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> traceProduct(@PathVariable UUID productId) {
        return inventoryService.listMovements(
                        null, productId, null, null, null, null, null, null, null, null, null, null, null)
                .stream()
                .map(MovementResponse::from)
                .toList();
    }

    @GetMapping("/trace/lot/{lotId}")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> traceLot(@PathVariable UUID lotId) {
        return inventoryService.listMovements(
                        null, null, lotId, null, null, null, null, null, null, null, null, null, null)
                .stream()
                .map(MovementResponse::from)
                .toList();
    }

    @GetMapping("/trace/serial/{serialId}")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public List<MovementResponse> traceSerial(@PathVariable UUID serialId) {
        return inventoryService.listMovements(
                        null, null, null, serialId, null, null, null, null, null, null, null, null, null)
                .stream()
                .map(MovementResponse::from)
                .toList();
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_ALERT_READ + "')")
    @Transactional(readOnly = true)
    public List<AlertResponse> alerts(
            @RequestParam(required = false) Boolean acknowledged,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) StockAlertType alertType
    ) {
        return inventoryService.listAlerts(acknowledged, warehouseId, productId, alertType).stream()
                .map(AlertResponse::from)
                .toList();
    }

    @PostMapping("/alerts/{id}/acknowledge")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_ALERT_READ + "')")
    public AlertResponse acknowledge(@PathVariable UUID id) {
        return AlertResponse.from(inventoryService.acknowledgeAlert(id));
    }

    @GetMapping("/valuation")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public ValuationResponse valuation(@RequestParam(required = false) UUID warehouseId) {
        List<ValuationLine> lines = inventoryService.valuation(warehouseId);
        BigDecimal total = lines.stream()
                .map(ValuationLine::value)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ValuationResponse(lines, total);
    }

    @PostMapping("/receive")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_ADJUST + "')")
    public BalanceResponse receive(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ReceiveRequest request
    ) {
        return BalanceResponse.from(inventoryService.receive(new ReceiveCommand(
                request.warehouseId(),
                request.locationId(),
                request.productId(),
                request.qty(),
                request.lotCode(),
                request.manufacturedOn(),
                request.expiresOn(),
                request.serialCodes(),
                request.reason(),
                request.reference(),
                principal == null ? null : principal.getUser().getId()
        )));
    }

    @PostMapping("/move")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_MOVE + "')")
    public BalanceResponse move(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody MoveRequest request
    ) {
        return BalanceResponse.from(inventoryService.move(new MoveCommand(
                request.warehouseId(),
                request.fromLocationId(),
                request.toLocationId(),
                request.productId(),
                request.lotId(),
                request.qty(),
                request.reason(),
                request.reference(),
                principal == null ? null : principal.getUser().getId()
        )));
    }

    @PostMapping("/adjust")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_ADJUST + "')")
    public BalanceResponse adjust(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AdjustRequest request
    ) {
        return BalanceResponse.from(inventoryService.adjust(new AdjustCommand(
                request.warehouseId(),
                request.locationId(),
                request.productId(),
                request.lotId(),
                request.qtyDelta(),
                request.reason(),
                request.reference(),
                principal == null ? null : principal.getUser().getId()
        )));
    }

    @PostMapping("/reserve")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_RESERVE + "')")
    public ReservationResponse reserve(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ReserveRequest request
    ) {
        return ReservationResponse.from(inventoryService.reserve(new ReserveCommand(
                request.warehouseId(),
                request.locationId(),
                request.productId(),
                request.lotId(),
                request.qty(),
                request.reference(),
                request.notes(),
                principal == null ? null : principal.getUser().getId()
        )));
    }

    @PostMapping("/reservations/{id}/release")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_RESERVE + "')")
    public ReservationResponse release(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        return ReservationResponse.from(inventoryService.releaseReservation(
                id, principal == null ? null : principal.getUser().getId()));
    }

    @PostMapping("/block")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_RESERVE + "')")
    public BalanceResponse block(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody BlockRequest request
    ) {
        return BalanceResponse.from(inventoryService.block(new BlockCommand(
                request.warehouseId(),
                request.locationId(),
                request.productId(),
                request.lotId(),
                request.qty(),
                request.holdLocation() != null && request.holdLocation(),
                request.reason(),
                request.reference(),
                principal == null ? null : principal.getUser().getId()
        )));
    }

    @PostMapping("/unblock")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_RESERVE + "')")
    public BalanceResponse unblock(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody UnblockRequest request
    ) {
        return BalanceResponse.from(inventoryService.unblock(
                request.warehouseId(),
                request.locationId(),
                request.productId(),
                request.lotId(),
                request.qty(),
                request.releaseLocation() != null && request.releaseLocation(),
                request.reason(),
                request.reference(),
                principal == null ? null : principal.getUser().getId()
        ));
    }

    @PostMapping("/allocate")
    @PreAuthorize("hasAuthority('" + Permissions.STOCK_READ + "')")
    @Transactional(readOnly = true)
    public AllocationResponse allocate(@Valid @RequestBody AllocateRequest request) {
        AllocationStrategy strategy = request.strategy();
        List<AllocationLine> lines = inventoryService.allocate(new AllocateCommand(
                request.warehouseId(),
                request.productId(),
                request.qty(),
                strategy
        ));
        AllocationStrategy used = strategy == null ? AllocationStrategy.FIFO : strategy;
        return new AllocationResponse(used, lines);
    }
}
