package com.company.application.movement;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.inventory.InventoryCommands.MoveCommand;
import com.company.application.inventory.InventoryCommands.ReverseMoveCommand;
import com.company.application.inventory.InventoryCommands.TransferCommand;
import com.company.application.inventory.InventoryService;
import com.company.application.inventory.StockBalance;
import com.company.application.inventory.StockBalanceRepository;
import com.company.application.inventory.StockMovement;
import com.company.application.inventory.StockMovementType;
import com.company.application.location.StorageLocation;
import com.company.application.location.WarehouseStructureService;
import com.company.application.product.Product;
import com.company.application.product.ProductService;
import com.company.application.product.ProductTrackingMode;
import com.company.application.warehouse.WarehouseService;

@Service
public class WarehouseMovementService {

    public static final String DOCUMENT_TYPE = "WAREHOUSE_MOVEMENT";

    private final WarehouseMovementRepository movementRepository;
    private final WarehouseMovementLineRepository lineRepository;
    private final WarehouseService warehouseService;
    private final WarehouseStructureService structureService;
    private final ProductService productService;
    private final InventoryService inventoryService;
    private final StockBalanceRepository balanceRepository;

    public WarehouseMovementService(
            WarehouseMovementRepository movementRepository,
            WarehouseMovementLineRepository lineRepository,
            WarehouseService warehouseService,
            WarehouseStructureService structureService,
            ProductService productService,
            InventoryService inventoryService,
            StockBalanceRepository balanceRepository
    ) {
        this.movementRepository = movementRepository;
        this.lineRepository = lineRepository;
        this.warehouseService = warehouseService;
        this.structureService = structureService;
        this.productService = productService;
        this.inventoryService = inventoryService;
        this.balanceRepository = balanceRepository;
    }

    @Transactional(readOnly = true)
    public List<WarehouseMovement> search(
            String q,
            UUID fromWarehouseId,
            WarehouseMovementStatus status,
            WarehouseMovementType movementType
    ) {
        return movementRepository.search(normalizeQ(q), fromWarehouseId, status, movementType);
    }

    @Transactional(readOnly = true)
    public WarehouseMovement get(UUID id) {
        return movementRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse movement not found"));
    }

    @Transactional(readOnly = true)
    public List<WarehouseMovementLine> listLines(UUID movementId) {
        get(movementId);
        return lineRepository.findByMovementIdOrderByLineNoAsc(movementId);
    }

    @Transactional(readOnly = true)
    public List<StockMovement> listLedger(UUID movementId) {
        get(movementId);
        return inventoryService.listMovementsByDocument(DOCUMENT_TYPE, movementId);
    }

    @Transactional
    public WarehouseMovement create(
            WarehouseMovementType movementType,
            UUID fromWarehouseId,
            UUID toWarehouseId,
            String reason,
            String reference,
            String notes,
            UUID actorUserId
    ) {
        if (movementType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "movementType is required");
        }
        warehouseService.requireActive(fromWarehouseId);
        UUID destWh = toWarehouseId == null ? fromWarehouseId : toWarehouseId;
        if (movementType == WarehouseMovementType.TRANSFER) {
            if (toWarehouseId == null || toWarehouseId.equals(fromWarehouseId)) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "TRANSFER requires a distinct toWarehouseId");
            }
            warehouseService.requireActive(toWarehouseId);
            destWh = toWarehouseId;
        } else {
            destWh = fromWarehouseId;
        }
        if (reason == null || reason.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "reason is required");
        }

        WarehouseMovement movement = new WarehouseMovement();
        movement.setNumber(nextNumber());
        movement.setMovementType(movementType);
        movement.setFromWarehouseId(fromWarehouseId);
        movement.setToWarehouseId(destWh);
        movement.setStatus(WarehouseMovementStatus.DRAFT);
        movement.setReason(reason.trim());
        movement.setReference(blankToNull(reference));
        movement.setNotes(blankToEmpty(notes));
        movement.setCreatedByUserId(actorUserId);
        return movementRepository.save(movement);
    }

    @Transactional
    public WarehouseMovement updateHeader(UUID id, String reason, String reference, String notes) {
        WarehouseMovement movement = get(id);
        requireDraft(movement);
        warehouseService.requireActive(movement.getFromWarehouseId());
        if (reason != null) {
            if (reason.isBlank()) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "reason is required");
            }
            movement.setReason(reason.trim());
        }
        if (reference != null) {
            movement.setReference(blankToNull(reference));
        }
        if (notes != null) {
            movement.setNotes(blankToEmpty(notes));
        }
        return movementRepository.save(movement);
    }

    @Transactional
    public WarehouseMovementLine upsertLine(UUID movementId, LineUpsert input) {
        WarehouseMovement movement = get(movementId);
        requireDraft(movement);
        warehouseService.requireActive(movement.getFromWarehouseId());
        if (movement.getMovementType() == WarehouseMovementType.TRANSFER) {
            warehouseService.requireActive(movement.getToWarehouseId());
        }
        Product product = productService.get(input.productId());
        StorageLocation from = requireLocation(input.fromLocationId(), movement.getFromWarehouseId());
        StorageLocation to = requireLocation(
                input.toLocationId(),
                movement.getMovementType() == WarehouseMovementType.TRANSFER
                        ? movement.getToWarehouseId()
                        : movement.getFromWarehouseId()
        );
        if (from.getId().equals(to.getId()) && movement.getMovementType() != WarehouseMovementType.TRANSFER) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to locations must differ");
        }
        if (input.qty() == null || input.qty().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qty must be > 0");
        }
        if (product.getTrackingMode() == ProductTrackingMode.LOT && input.lotId() == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "lotId is required for LOT products");
        }

        WarehouseMovementLine line;
        if (input.lineId() != null) {
            line = lineRepository.findByIdAndMovementId(input.lineId(), movementId)
                    .orElseThrow(() -> new ResourceNotFoundException("Movement line not found"));
        } else {
            line = new WarehouseMovementLine();
            line.setMovementId(movementId);
            line.setLineNo(lineRepository.findMaxLineNo(movementId) + 1);
        }
        line.setProductId(product.getId());
        line.setLotId(product.getTrackingMode() == ProductTrackingMode.LOT ? input.lotId() : null);
        line.setFromLocationId(from.getId());
        line.setToLocationId(to.getId());
        line.setQty(input.qty());
        line.setSerialCodes(blankToEmpty(input.serialCodes()));
        line.setNotes(blankToEmpty(input.notes()));
        return lineRepository.save(line);
    }

    @Transactional
    public void deleteLine(UUID movementId, UUID lineId) {
        WarehouseMovement movement = get(movementId);
        requireDraft(movement);
        WarehouseMovementLine line = lineRepository.findByIdAndMovementId(lineId, movementId)
                .orElseThrow(() -> new ResourceNotFoundException("Movement line not found"));
        lineRepository.delete(line);
    }

    @Transactional
    public WarehouseMovement validate(UUID id, UUID actorUserId) {
        WarehouseMovement movement = get(id);
        if (movement.getStatus() != WarehouseMovementStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only DRAFT can be validated");
        }
        warehouseService.requireActive(movement.getFromWarehouseId());
        if (movement.getMovementType() == WarehouseMovementType.TRANSFER) {
            warehouseService.requireActive(movement.getToWarehouseId());
        }
        List<WarehouseMovementLine> lines = lineRepository.findByMovementIdOrderByLineNoAsc(id);
        if (lines.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Movement has no lines");
        }
        for (WarehouseMovementLine line : lines) {
            Product product = productService.get(line.getProductId());
            StockBalance balance = balanceRepository.findGrain(
                            movement.getFromWarehouseId(),
                            line.getFromLocationId(),
                            line.getProductId(),
                            line.getLotId())
                    .orElseThrow(() -> new ApplicationException(
                            ErrorCode.VALIDATION_FAILED,
                            "No stock balance at source for line " + line.getLineNo()));
            if (balance.available().compareTo(line.getQty()) < 0) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "Insufficient available qty on line " + line.getLineNo()
                                + " (available " + balance.available() + ")"
                );
            }
            if (product.getTrackingMode() == ProductTrackingMode.SERIAL) {
                // serials optional at validate; enforced loosely
            }
            softZoneHint(movement.getMovementType(), line);
        }
        movement.setStatus(WarehouseMovementStatus.VALIDATED);
        movement.setValidatedAt(Instant.now());
        movement.setValidatedByUserId(actorUserId);
        return movementRepository.save(movement);
    }

    @Transactional
    public WarehouseMovement approve(UUID id, UUID actorUserId) {
        WarehouseMovement movement = get(id);
        if (movement.getStatus() != WarehouseMovementStatus.VALIDATED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only VALIDATED can be approved");
        }
        warehouseService.requireActive(movement.getFromWarehouseId());
        movement.setStatus(WarehouseMovementStatus.APPROVED);
        movement.setApprovedAt(Instant.now());
        movement.setApprovedByUserId(actorUserId);
        return movementRepository.save(movement);
    }

    @Transactional
    public WarehouseMovement post(UUID id, UUID actorUserId) {
        WarehouseMovement movement = get(id);
        if (movement.getStatus() != WarehouseMovementStatus.APPROVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only APPROVED can be posted");
        }
        warehouseService.requireActive(movement.getFromWarehouseId());
        if (movement.getMovementType() == WarehouseMovementType.TRANSFER) {
            warehouseService.requireActive(movement.getToWarehouseId());
        }
        List<WarehouseMovementLine> lines = lineRepository.findByMovementIdOrderByLineNoAsc(id);
        StockMovementType ledgerType = ledgerTypeFor(movement.getMovementType());
        String reason = movement.getReason();
        if (movement.getMovementType() == WarehouseMovementType.REPLENISH && !reason.contains("REPLENISH")) {
            reason = "REPLENISH: " + reason;
        }

        for (WarehouseMovementLine line : lines) {
            if (movement.getMovementType() == WarehouseMovementType.TRANSFER) {
                inventoryService.transfer(new TransferCommand(
                        movement.getFromWarehouseId(),
                        movement.getToWarehouseId(),
                        line.getFromLocationId(),
                        line.getToLocationId(),
                        line.getProductId(),
                        line.getLotId(),
                        line.getQty(),
                        reason,
                        movement.getNumber(),
                        actorUserId,
                        DOCUMENT_TYPE,
                        movement.getId()
                ));
            } else {
                inventoryService.move(new MoveCommand(
                        movement.getFromWarehouseId(),
                        line.getFromLocationId(),
                        line.getToLocationId(),
                        line.getProductId(),
                        line.getLotId(),
                        line.getQty(),
                        reason,
                        movement.getNumber(),
                        actorUserId,
                        ledgerType,
                        DOCUMENT_TYPE,
                        movement.getId()
                ));
            }
        }
        movement.setStatus(WarehouseMovementStatus.POSTED);
        movement.setPostedAt(Instant.now());
        movement.setPostedByUserId(actorUserId);
        return movementRepository.save(movement);
    }

    @Transactional
    public WarehouseMovement cancel(UUID id, String cancelReason, UUID actorUserId) {
        WarehouseMovement movement = get(id);
        if (movement.getStatus() == WarehouseMovementStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Already cancelled");
        }
        warehouseService.requireActive(movement.getFromWarehouseId());

        if (movement.getStatus() == WarehouseMovementStatus.POSTED) {
            if (movement.getMovementType() == WarehouseMovementType.TRANSFER) {
                warehouseService.requireActive(movement.getToWarehouseId());
            }
            List<WarehouseMovementLine> lines = lineRepository.findByMovementIdOrderByLineNoAsc(id);
            StockMovementType ledgerType = ledgerTypeFor(movement.getMovementType());
            for (WarehouseMovementLine line : lines) {
                if (movement.getMovementType() == WarehouseMovementType.TRANSFER) {
                    inventoryService.reverseTransfer(new TransferCommand(
                            movement.getFromWarehouseId(),
                            movement.getToWarehouseId(),
                            line.getFromLocationId(),
                            line.getToLocationId(),
                            line.getProductId(),
                            line.getLotId(),
                            line.getQty(),
                            "Cancel reverse " + movement.getNumber(),
                            movement.getNumber(),
                            actorUserId,
                            DOCUMENT_TYPE,
                            movement.getId()
                    ));
                } else {
                    inventoryService.reverseMove(new ReverseMoveCommand(
                            movement.getFromWarehouseId(),
                            line.getFromLocationId(),
                            line.getToLocationId(),
                            line.getProductId(),
                            line.getLotId(),
                            line.getQty(),
                            "Cancel reverse " + movement.getNumber(),
                            movement.getNumber(),
                            actorUserId,
                            ledgerType,
                            DOCUMENT_TYPE,
                            movement.getId()
                    ));
                }
            }
        }

        movement.setStatus(WarehouseMovementStatus.CANCELLED);
        movement.setCancelledAt(Instant.now());
        movement.setCancelledByUserId(actorUserId);
        movement.setCancelReason(blankToEmpty(cancelReason));
        return movementRepository.save(movement);
    }

    private void softZoneHint(WarehouseMovementType type, WarehouseMovementLine line) {
        // Soft guidance only — does not fail. Could be extended to look up zone via shelf chain.
        // Kept as intentional no-op hard fail; location status gates remain in InventoryService.
        if (type == null) {
            return;
        }
    }

    private static StockMovementType ledgerTypeFor(WarehouseMovementType type) {
        return switch (type) {
            case PUTAWAY -> StockMovementType.PUTAWAY;
            case RELOCATE, REPLENISH, PICK, PACK -> StockMovementType.MOVE;
            case TRANSFER -> StockMovementType.MOVE; // unused for transfer path
        };
    }

    private StorageLocation requireLocation(UUID locationId, UUID warehouseId) {
        StorageLocation location = structureService.getLocation(locationId);
        if (!location.getWarehouseId().equals(warehouseId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Location does not belong to warehouse");
        }
        return location;
    }

    private void requireDraft(WarehouseMovement movement) {
        if (movement.getStatus() != WarehouseMovementStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Movement is not DRAFT");
        }
    }

    private String nextNumber() {
        long next = movementRepository.findMaxNumberSequence() + 1;
        return String.format(Locale.ROOT, "MOV-%05d", next);
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    public record LineUpsert(
            UUID lineId,
            UUID productId,
            UUID lotId,
            UUID fromLocationId,
            UUID toLocationId,
            BigDecimal qty,
            String serialCodes,
            String notes
    ) {
    }
}
