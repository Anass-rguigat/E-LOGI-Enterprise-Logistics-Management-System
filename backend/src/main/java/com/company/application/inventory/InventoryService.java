package com.company.application.inventory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.EmployeeRepository;
import com.company.application.inventory.InventoryCommands.AllocateCommand;
import com.company.application.inventory.InventoryCommands.AllocationLine;
import com.company.application.inventory.InventoryCommands.AdjustCommand;
import com.company.application.inventory.InventoryCommands.BlockCommand;
import com.company.application.inventory.InventoryCommands.MoveCommand;
import com.company.application.inventory.InventoryCommands.ReceiveCommand;
import com.company.application.inventory.InventoryCommands.ReverseReceiptCommand;
import com.company.application.inventory.InventoryCommands.ReverseMoveCommand;
import com.company.application.inventory.InventoryCommands.TransferCommand;
import com.company.application.inventory.InventoryCommands.ReserveCommand;
import com.company.application.inventory.InventoryCommands.ValuationLine;
import com.company.application.location.LocationStatus;
import com.company.application.location.LocationType;
import com.company.application.location.StorageLocation;
import com.company.application.location.WarehouseStructureService;
import com.company.application.location.ZoneOpsRules;
import com.company.application.product.Product;
import com.company.application.product.ProductRepository;
import com.company.application.product.ProductService;
import com.company.application.product.ProductTrackingMode;
import com.company.application.warehouse.WarehouseService;

@Service
public class InventoryService {

    private static final int EXPIRING_DAYS = 30;
    private static final BigDecimal CM3_TO_M3 = new BigDecimal("0.000001");

    private final WarehouseService warehouseService;
    private final WarehouseStructureService structureService;
    private final ProductService productService;
    private final ProductRepository productRepository;
    private final StockLotRepository lotRepository;
    private final StockSerialRepository serialRepository;
    private final StockBalanceRepository balanceRepository;
    private final StockMovementRepository movementRepository;
    private final StockReservationRepository reservationRepository;
    private final StockAlertRepository alertRepository;
    private final EmployeeRepository employeeRepository;

    public InventoryService(
            WarehouseService warehouseService,
            WarehouseStructureService structureService,
            ProductService productService,
            ProductRepository productRepository,
            StockLotRepository lotRepository,
            StockSerialRepository serialRepository,
            StockBalanceRepository balanceRepository,
            StockMovementRepository movementRepository,
            StockReservationRepository reservationRepository,
            StockAlertRepository alertRepository,
            EmployeeRepository employeeRepository
    ) {
        this.warehouseService = warehouseService;
        this.structureService = structureService;
        this.productService = productService;
        this.productRepository = productRepository;
        this.lotRepository = lotRepository;
        this.serialRepository = serialRepository;
        this.balanceRepository = balanceRepository;
        this.movementRepository = movementRepository;
        this.reservationRepository = reservationRepository;
        this.alertRepository = alertRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<StockBalance> listBalances(UUID warehouseId, UUID locationId, UUID productId, UUID lotId) {
        return balanceRepository.search(warehouseId, locationId, productId, lotId);
    }

    @Transactional(readOnly = true)
    public List<StockLot> listLots(String q, UUID productId, StockLotStatus status) {
        return lotRepository.search(normalizeQ(q), productId, status);
    }

    @Transactional(readOnly = true)
    public List<StockSerial> listSerials(String q, UUID productId, StockSerialStatus status, UUID locationId) {
        return serialRepository.search(normalizeQ(q), productId, status, locationId);
    }

    @Transactional(readOnly = true)
    public List<StockMovement> listMovements(
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            UUID serialId,
            UUID fromLocationId,
            UUID toLocationId,
            String documentType,
            UUID documentId,
            UUID employeeId,
            StockMovementType movementType,
            Instant from,
            Instant to,
            String q
    ) {
        Instant fromTs = from == null ? Instant.EPOCH : from;
        Instant toTs = to == null ? Instant.parse("9999-12-31T00:00:00Z") : to;
        return movementRepository.search(
                warehouseId,
                productId,
                lotId,
                serialId,
                fromLocationId,
                toLocationId,
                documentType,
                documentId,
                employeeId,
                movementType,
                fromTs,
                toTs,
                normalizeQ(q),
                org.springframework.data.domain.PageRequest.of(0, 500)
        );
    }

    @Transactional(readOnly = true)
    public List<StockMovement> listMovements(UUID warehouseId, UUID productId) {
        return listMovements(
                warehouseId, productId, null, null, null, null, null, null, null, null, null, null, null);
    }

    @Transactional(readOnly = true)
    public List<StockAlert> listAlerts(
            Boolean acknowledged,
            UUID warehouseId,
            UUID productId,
            StockAlertType alertType
    ) {
        return alertRepository.search(acknowledged, warehouseId, productId, alertType);
    }

    @Transactional
    public StockBalance receive(ReceiveCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation location = requireLocationInWarehouse(command.locationId(), command.warehouseId());
        validatePutawayLocation(location);

        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = null;

        if (product.getTrackingMode() == ProductTrackingMode.LOT) {
            String lotCode = requireText(command.lotCode(), "lotCode");
            StockLot lot = lotRepository
                    .findByProductIdAndLotCodeIgnoreCaseAndDeletedAtIsNull(product.getId(), lotCode)
                    .orElseGet(() -> {
                        StockLot created = new StockLot();
                        created.setProductId(product.getId());
                        created.setLotCode(lotCode.trim());
                        created.setManufacturedOn(command.manufacturedOn());
                        created.setExpiresOn(resolveExpiresOn(product, command.manufacturedOn(), command.expiresOn()));
                        created.setStatus(StockLotStatus.ACTIVE);
                        created.setNotes("");
                        return lotRepository.save(created);
                    });
            if (command.manufacturedOn() != null) {
                lot.setManufacturedOn(command.manufacturedOn());
            }
            if (command.expiresOn() != null || (lot.getExpiresOn() == null && product.getShelfLifeDays() != null)) {
                lot.setExpiresOn(resolveExpiresOn(product, command.manufacturedOn(), command.expiresOn()));
            }
            lotRepository.save(lot);
            lotId = lot.getId();
        } else if (command.lotCode() != null && !command.lotCode().isBlank()) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "lotCode is only allowed for LOT-tracked products");
        }

        List<UUID> createdSerialIds = new ArrayList<>();
        if (product.getTrackingMode() == ProductTrackingMode.SERIAL) {
            List<String> serials = command.serialCodes() == null ? List.of() : command.serialCodes();
            if (serials.isEmpty()) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "serialCodes are required for SERIAL-tracked products");
            }
            if (serials.size() != qty.intValueExact()) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "serialCodes count must equal qty for SERIAL-tracked products"
                );
            }
            Set<String> seen = new HashSet<>();
            for (String raw : serials) {
                String code = requireText(raw, "serialCode");
                String key = code.toUpperCase(Locale.ROOT);
                if (!seen.add(key)) {
                    throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Duplicate serial: " + code);
                }
                if (serialRepository.existsByProductIdAndSerialCodeIgnoreCaseAndDeletedAtIsNull(
                        product.getId(), code)) {
                    throw new ApplicationException(ErrorCode.CONFLICT, "Serial already exists: " + code);
                }
                StockSerial serial = new StockSerial();
                serial.setProductId(product.getId());
                serial.setLotId(lotId);
                serial.setSerialCode(code);
                serial.setStatus(StockSerialStatus.AVAILABLE);
                serial.setLocationId(location.getId());
                serial.setNotes("");
                serialRepository.save(serial);
                createdSerialIds.add(serial.getId());
            }
        }

        StockBalance balance = addOnHand(command.warehouseId(), location.getId(), product.getId(), lotId, qty);
        recordLedger(
                StockMovementType.RECEIPT,
                command.warehouseId(),
                product.getId(),
                lotId,
                null,
                location.getId(),
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                createdSerialIds
        );
        refreshOccupancy(location.getId());
        refreshAlerts(command.warehouseId(), product);
        return balance;
    }

    @Transactional
    public StockBalance reverseReceipt(ReverseReceiptCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation location = requireLocationInWarehouse(command.locationId(), command.warehouseId());
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = command.lotId();
        if (product.getTrackingMode() == ProductTrackingMode.LOT && lotId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "lotId is required to reverse LOT receipt");
        }
        if (product.getTrackingMode() != ProductTrackingMode.LOT) {
            lotId = null;
        }
        StockBalance balance = requireBalance(command.warehouseId(), location.getId(), product.getId(), lotId);
        if (balance.available().compareTo(qty) < 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot reverse receipt: insufficient available qty (reserved or moved)"
            );
        }
        balance.setQtyOnHand(balance.getQtyOnHand().subtract(qty));
        balanceRepository.save(balance);
        List<UUID> serialIds = new ArrayList<>();
        if (product.getTrackingMode() == ProductTrackingMode.SERIAL) {
            List<StockSerial> serials = serialRepository.search(
                    null, product.getId(), StockSerialStatus.AVAILABLE, location.getId());
            int needed = qty.intValueExact();
            if (serials.size() < needed) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Cannot reverse: not enough AVAILABLE serials at location");
            }
            for (int i = 0; i < needed; i++) {
                StockSerial serial = serials.get(i);
                serial.setStatus(StockSerialStatus.SCRAPPED);
                serialRepository.save(serial);
                serialIds.add(serial.getId());
            }
        }
        recordLedger(
                StockMovementType.ADJUST,
                command.warehouseId(),
                product.getId(),
                lotId,
                location.getId(),
                null,
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                serialIds
        );
        refreshOccupancy(location.getId());
        refreshAlerts(command.warehouseId(), product);
        return balance;
    }

    @Transactional(readOnly = true)
    public List<StockMovement> listMovementsByDocument(String documentType, UUID documentId) {
        return movementRepository.findByDocumentTypeAndDocumentIdOrderByCreatedAtDesc(documentType, documentId);
    }

    @Transactional
    public StockBalance move(MoveCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation from = requireLocationInWarehouse(command.fromLocationId(), command.warehouseId());
        StorageLocation to = requireLocationInWarehouse(command.toLocationId(), command.warehouseId());
        if (from.getId().equals(to.getId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to locations must differ");
        }
        validatePutawayLocation(to);
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = resolveLotId(product, command.lotId());

        StockBalance source = requireBalance(command.warehouseId(), from.getId(), product.getId(), lotId);
        if (source.available().compareTo(qty) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Insufficient available qty to move");
        }
        source.setQtyOnHand(source.getQtyOnHand().subtract(qty));
        balanceRepository.save(source);

        StockBalance target = addOnHand(command.warehouseId(), to.getId(), product.getId(), lotId, qty);
        StockMovementType ledgerType = command.ledgerType() == null ? StockMovementType.MOVE : command.ledgerType();
        List<UUID> movedSerialIds = moveSerials(product, from.getId(), to.getId(), qty);
        recordLedger(
                ledgerType,
                command.warehouseId(),
                product.getId(),
                lotId,
                from.getId(),
                to.getId(),
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                movedSerialIds
        );
        refreshOccupancy(from.getId());
        refreshOccupancy(to.getId());
        refreshAlerts(command.warehouseId(), product);
        return target;
    }

    @Transactional
    public StockBalance transfer(TransferCommand command) {
        if (command.fromWarehouseId().equals(command.toWarehouseId())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Transfer requires distinct warehouses");
        }
        warehouseService.requireActive(command.fromWarehouseId());
        warehouseService.requireActive(command.toWarehouseId());
        Product product = productService.get(command.productId());
        StorageLocation from = requireLocationInWarehouse(command.fromLocationId(), command.fromWarehouseId());
        StorageLocation to = requireLocationInWarehouse(command.toLocationId(), command.toWarehouseId());
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = resolveLotId(product, command.lotId());

        StockBalance source = requireBalance(
                command.fromWarehouseId(), from.getId(), product.getId(), lotId);
        if (source.available().compareTo(qty) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Insufficient available qty to transfer");
        }
        source.setQtyOnHand(source.getQtyOnHand().subtract(qty));
        balanceRepository.save(source);

        StockBalance target = addOnHand(
                command.toWarehouseId(), to.getId(), product.getId(), lotId, qty);
        List<UUID> movedSerialIds = moveSerials(product, from.getId(), to.getId(), qty);
        recordLedger(
                StockMovementType.TRANSFER_OUT,
                command.fromWarehouseId(),
                product.getId(),
                lotId,
                from.getId(),
                null,
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                movedSerialIds
        );
        recordLedger(
                StockMovementType.TRANSFER_IN,
                command.toWarehouseId(),
                product.getId(),
                lotId,
                null,
                to.getId(),
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                movedSerialIds
        );
        refreshOccupancy(from.getId());
        refreshOccupancy(to.getId());
        refreshAlerts(command.fromWarehouseId(), product);
        refreshAlerts(command.toWarehouseId(), product);
        return target;
    }

    @Transactional
    public void reverseMove(ReverseMoveCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation from = requireLocationInWarehouse(command.fromLocationId(), command.warehouseId());
        StorageLocation to = requireLocationInWarehouse(command.toLocationId(), command.warehouseId());
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = resolveLotId(product, command.lotId());

        StockBalance atDest = requireBalance(command.warehouseId(), to.getId(), product.getId(), lotId);
        if (atDest.available().compareTo(qty) < 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot reverse move: insufficient available qty at destination"
            );
        }
        atDest.setQtyOnHand(atDest.getQtyOnHand().subtract(qty));
        balanceRepository.save(atDest);
        addOnHand(command.warehouseId(), from.getId(), product.getId(), lotId, qty);
        List<UUID> movedSerialIds = moveSerials(product, to.getId(), from.getId(), qty);
        StockMovementType ledgerType = command.ledgerType() == null ? StockMovementType.MOVE : command.ledgerType();
        recordLedger(
                ledgerType,
                command.warehouseId(),
                product.getId(),
                lotId,
                to.getId(),
                from.getId(),
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                movedSerialIds
        );
        refreshOccupancy(from.getId());
        refreshOccupancy(to.getId());
        refreshAlerts(command.warehouseId(), product);
    }

    @Transactional
    public void reverseTransfer(TransferCommand command) {
        // Reverse: remove from dest, add back to source
        warehouseService.requireActive(command.fromWarehouseId());
        warehouseService.requireActive(command.toWarehouseId());
        Product product = productService.get(command.productId());
        StorageLocation from = requireLocationInWarehouse(command.fromLocationId(), command.fromWarehouseId());
        StorageLocation to = requireLocationInWarehouse(command.toLocationId(), command.toWarehouseId());
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = resolveLotId(product, command.lotId());

        StockBalance atDest = requireBalance(command.toWarehouseId(), to.getId(), product.getId(), lotId);
        if (atDest.available().compareTo(qty) < 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot reverse transfer: insufficient available qty at destination"
            );
        }
        atDest.setQtyOnHand(atDest.getQtyOnHand().subtract(qty));
        balanceRepository.save(atDest);
        addOnHand(command.fromWarehouseId(), from.getId(), product.getId(), lotId, qty);
        List<UUID> movedSerialIds = moveSerials(product, to.getId(), from.getId(), qty);
        recordLedger(
                StockMovementType.TRANSFER_OUT,
                command.toWarehouseId(),
                product.getId(),
                lotId,
                to.getId(),
                null,
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                movedSerialIds
        );
        recordLedger(
                StockMovementType.TRANSFER_IN,
                command.fromWarehouseId(),
                product.getId(),
                lotId,
                null,
                from.getId(),
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId(),
                movedSerialIds
        );
        refreshOccupancy(from.getId());
        refreshOccupancy(to.getId());
        refreshAlerts(command.fromWarehouseId(), product);
        refreshAlerts(command.toWarehouseId(), product);
    }

    @Transactional
    public StockBalance adjust(AdjustCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation location = requireLocationInWarehouse(command.locationId(), command.warehouseId());
        if (command.qtyDelta() == null || command.qtyDelta().compareTo(BigDecimal.ZERO) == 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qtyDelta must be non-zero");
        }
        if (blankToEmpty(command.reason()).isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "reason is required for adjustments");
        }
        UUID lotId = resolveLotId(product, command.lotId());
        BigDecimal delta = command.qtyDelta();
        StockBalance balance;
        if (delta.compareTo(BigDecimal.ZERO) > 0) {
            validatePutawayLocation(location);
            balance = addOnHand(command.warehouseId(), location.getId(), product.getId(), lotId, delta);
        } else {
            BigDecimal qty = delta.abs();
            balance = requireBalance(command.warehouseId(), location.getId(), product.getId(), lotId);
            if (balance.available().compareTo(qty) < 0) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Insufficient available qty to adjust down");
            }
            balance.setQtyOnHand(balance.getQtyOnHand().subtract(qty));
            balanceRepository.save(balance);
        }
        recordMovement(
                StockMovementType.ADJUST,
                command.warehouseId(),
                product.getId(),
                lotId,
                delta.compareTo(BigDecimal.ZERO) < 0 ? location.getId() : null,
                delta.compareTo(BigDecimal.ZERO) > 0 ? location.getId() : null,
                delta.abs(),
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId()
        );
        refreshOccupancy(location.getId());
        refreshAlerts(command.warehouseId(), product);
        return balance;
    }

    @Transactional
    public StockBalance reverseAdjust(AdjustCommand command) {
        // Reverse a prior adjustment by applying the opposite delta with availability checks.
        BigDecimal opposite = command.qtyDelta() == null ? null : command.qtyDelta().negate();
        return adjust(new AdjustCommand(
                command.warehouseId(),
                command.locationId(),
                command.productId(),
                command.lotId(),
                opposite,
                blankToEmpty(command.reason()).isBlank() ? "Reverse adjust" : command.reason(),
                command.reference(),
                command.actorUserId(),
                command.documentType(),
                command.documentId()
        ));
    }

    @Transactional
    public StockReservation reserve(ReserveCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation location = requireLocationInWarehouse(command.locationId(), command.warehouseId());
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = resolveLotId(product, command.lotId());
        StockBalance balance = requireBalance(command.warehouseId(), location.getId(), product.getId(), lotId);
        if (balance.available().compareTo(qty) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Insufficient available qty to reserve");
        }
        balance.setQtyReserved(balance.getQtyReserved().add(qty));
        balanceRepository.save(balance);

        StockReservation reservation = new StockReservation();
        reservation.setWarehouseId(command.warehouseId());
        reservation.setLocationId(location.getId());
        reservation.setProductId(product.getId());
        reservation.setLotId(lotId);
        reservation.setBalanceId(balance.getId());
        reservation.setQty(qty);
        reservation.setStatus(StockReservationStatus.OPEN);
        reservation.setReference(command.reference());
        reservation.setNotes(blankToEmpty(command.notes()));
        reservation = reservationRepository.save(reservation);

        recordMovement(
                StockMovementType.RESERVE,
                command.warehouseId(),
                product.getId(),
                lotId,
                location.getId(),
                null,
                qty,
                blankToEmpty(command.notes()),
                command.reference(),
                command.actorUserId()
        );
        return reservation;
    }

    @Transactional
    public StockReservation releaseReservation(UUID reservationId, UUID actorUserId) {
        StockReservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Reservation not found"));
        if (reservation.getStatus() != StockReservationStatus.OPEN) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reservation is not OPEN");
        }
        warehouseService.requireActive(reservation.getWarehouseId());
        StockBalance balance = balanceRepository.findById(reservation.getBalanceId())
                .orElseThrow(() -> new ResourceNotFoundException("Balance not found"));
        if (balance.getQtyReserved().compareTo(reservation.getQty()) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reserved qty inconsistent");
        }
        balance.setQtyReserved(balance.getQtyReserved().subtract(reservation.getQty()));
        balanceRepository.save(balance);
        reservation.setStatus(StockReservationStatus.RELEASED);
        reservation.setReleasedAt(Instant.now());
        reservationRepository.save(reservation);
        recordMovement(
                StockMovementType.RELEASE,
                reservation.getWarehouseId(),
                reservation.getProductId(),
                reservation.getLotId(),
                reservation.getLocationId(),
                null,
                reservation.getQty(),
                "Reservation released",
                reservation.getReference(),
                actorUserId
        );
        return reservation;
    }

    @Transactional
    public StockBalance block(BlockCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        StorageLocation location = requireLocationInWarehouse(command.locationId(), command.warehouseId());
        BigDecimal qty = requirePositiveQty(command.qty());
        UUID lotId = resolveLotId(product, command.lotId());
        StockBalance balance = requireBalance(command.warehouseId(), location.getId(), product.getId(), lotId);
        if (balance.available().compareTo(qty) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Insufficient available qty to block");
        }
        balance.setQtyBlocked(balance.getQtyBlocked().add(qty));
        balanceRepository.save(balance);
        if (command.holdLocation()) {
            structureService.holdLocation(location.getId());
        }
        StockMovementType type = location.getLocationType() == LocationType.DAMAGED
                ? StockMovementType.DAMAGE
                : location.getLocationType() == LocationType.QUARANTINE
                ? StockMovementType.QUARANTINE
                : StockMovementType.BLOCK;
        recordMovement(
                type,
                command.warehouseId(),
                product.getId(),
                lotId,
                location.getId(),
                null,
                qty,
                blankToEmpty(command.reason()),
                command.reference(),
                command.actorUserId()
        );
        return balance;
    }

    @Transactional
    public StockBalance unblock(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty,
            boolean releaseLocation,
            String reason,
            String reference,
            UUID actorUserId
    ) {
        warehouseService.requireActive(warehouseId);
        Product product = productService.get(productId);
        StorageLocation location = requireLocationInWarehouse(locationId, warehouseId);
        BigDecimal amount = requirePositiveQty(qty);
        UUID resolvedLot = resolveLotId(product, lotId);
        StockBalance balance = requireBalance(warehouseId, location.getId(), product.getId(), resolvedLot);
        if (balance.getQtyBlocked().compareTo(amount) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Insufficient blocked qty");
        }
        balance.setQtyBlocked(balance.getQtyBlocked().subtract(amount));
        balanceRepository.save(balance);
        if (releaseLocation && location.getStatus() == LocationStatus.HOLD) {
            structureService.releaseLocation(location.getId());
        }
        recordMovement(
                StockMovementType.UNBLOCK,
                warehouseId,
                product.getId(),
                resolvedLot,
                location.getId(),
                null,
                amount,
                blankToEmpty(reason),
                reference,
                actorUserId
        );
        return balance;
    }

    @Transactional(readOnly = true)
    public List<AllocationLine> allocate(AllocateCommand command) {
        warehouseService.requireActive(command.warehouseId());
        Product product = productService.get(command.productId());
        BigDecimal needed = requirePositiveQty(command.qty());
        AllocationStrategy strategy = command.strategy() == null
                ? (product.getTrackingMode() == ProductTrackingMode.LOT
                        || product.getShelfLifeDays() != null
                        ? AllocationStrategy.FEFO
                        : AllocationStrategy.FIFO)
                : command.strategy();
        List<StockBalance> candidates = balanceRepository.findAllocatable(
                command.warehouseId(), product.getId(), strategy.name());
        List<AllocationLine> lines = new ArrayList<>();
        BigDecimal remaining = needed;
        for (StockBalance balance : candidates) {
            if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
                break;
            }
            BigDecimal available = balance.available();
            if (available.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            BigDecimal take = available.min(remaining);
            lines.add(new AllocationLine(
                    balance.getId(),
                    balance.getLocationId(),
                    balance.getLotId(),
                    available,
                    take
            ));
            remaining = remaining.subtract(take);
        }
        if (remaining.compareTo(BigDecimal.ZERO) > 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Insufficient available stock to allocate " + needed + " (short " + remaining + ")"
            );
        }
        return lines;
    }

    @Transactional(readOnly = true)
    public List<ValuationLine> valuation(UUID warehouseId) {
        List<StockBalance> balances = balanceRepository.search(warehouseId, null, null, null);
        record Agg(UUID warehouseId, UUID productId, BigDecimal qty) {
        }
        java.util.Map<String, Agg> map = new java.util.LinkedHashMap<>();
        for (StockBalance b : balances) {
            String key = b.getWarehouseId() + "|" + b.getProductId();
            Agg existing = map.get(key);
            if (existing == null) {
                map.put(key, new Agg(b.getWarehouseId(), b.getProductId(), b.getQtyOnHand()));
            } else {
                map.put(key, new Agg(existing.warehouseId(), existing.productId(),
                        existing.qty().add(b.getQtyOnHand())));
            }
        }
        List<ValuationLine> lines = new ArrayList<>();
        for (Agg agg : map.values()) {
            Product product = productRepository.findById(agg.productId()).orElse(null);
            if (product == null || product.getDeletedAt() != null) {
                continue;
            }
            BigDecimal cost = product.getStandardCost() == null ? BigDecimal.ZERO : product.getStandardCost();
            lines.add(new ValuationLine(
                    agg.warehouseId(),
                    product.getId(),
                    product.getSku(),
                    product.getName(),
                    agg.qty(),
                    cost,
                    product.getCurrency() == null ? "MAD" : product.getCurrency(),
                    agg.qty().multiply(cost).setScale(4, RoundingMode.HALF_UP)
            ));
        }
        return lines;
    }

    @Transactional
    public StockAlert acknowledgeAlert(UUID alertId) {
        StockAlert alert = alertRepository.findById(alertId)
                .orElseThrow(() -> new ResourceNotFoundException("Alert not found"));
        alert.setAcknowledged(true);
        return alertRepository.save(alert);
    }

    @Transactional
    public void refreshAlertsForProduct(UUID warehouseId, UUID productId) {
        Product product = productService.get(productId);
        if (warehouseId != null) {
            warehouseService.requireActive(warehouseId);
            refreshAlerts(warehouseId, product);
        } else {
            refreshAlerts(null, product);
        }
    }

    private StockBalance addOnHand(
            UUID warehouseId,
            UUID locationId,
            UUID productId,
            UUID lotId,
            BigDecimal qty
    ) {
        StockBalance balance = balanceRepository.findGrain(warehouseId, locationId, productId, lotId)
                .orElseGet(() -> {
                    StockBalance created = new StockBalance();
                    created.setWarehouseId(warehouseId);
                    created.setLocationId(locationId);
                    created.setProductId(productId);
                    created.setLotId(lotId);
                    created.setQtyOnHand(BigDecimal.ZERO);
                    created.setQtyReserved(BigDecimal.ZERO);
                    created.setQtyBlocked(BigDecimal.ZERO);
                    return created;
                });
        balance.setQtyOnHand(balance.getQtyOnHand().add(qty));
        return balanceRepository.save(balance);
    }

    private StockBalance requireBalance(UUID warehouseId, UUID locationId, UUID productId, UUID lotId) {
        return balanceRepository.findGrain(warehouseId, locationId, productId, lotId)
                .orElseThrow(() -> {
                    String locCode;
                    try {
                        StorageLocation loc = structureService.getLocation(locationId);
                        locCode = loc.getCode() == null || loc.getCode().isBlank()
                                ? locationId.toString()
                                : loc.getCode();
                    } catch (RuntimeException ignored) {
                        locCode = locationId.toString();
                    }
                    String sku;
                    try {
                        sku = productRepository.findByIdAndDeletedAtIsNull(productId)
                                .map(Product::getSku)
                                .orElse(productId.toString());
                    } catch (RuntimeException ignored) {
                        sku = productId.toString();
                    }
                    return new ApplicationException(
                            ErrorCode.VALIDATION_FAILED,
                            "No stock for " + sku + " at location " + locCode
                                    + " — receive/putaway stock there before completing this move");
                });
    }

    private void recordMovement(
            StockMovementType type,
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            UUID fromLocationId,
            UUID toLocationId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId
    ) {
        recordLedger(type, warehouseId, productId, lotId, fromLocationId, toLocationId,
                qty, reason, reference, actorUserId, null, null, List.of());
    }

    private void recordMovement(
            StockMovementType type,
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            UUID fromLocationId,
            UUID toLocationId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId,
            String documentType,
            UUID documentId
    ) {
        recordLedger(type, warehouseId, productId, lotId, fromLocationId, toLocationId,
                qty, reason, reference, actorUserId, documentType, documentId, List.of());
    }

    private void recordLedger(
            StockMovementType type,
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            UUID fromLocationId,
            UUID toLocationId,
            BigDecimal qty,
            String reason,
            String reference,
            UUID actorUserId,
            String documentType,
            UUID documentId,
            List<UUID> serialIds
    ) {
        UUID employeeId = null;
        if (actorUserId != null) {
            employeeId = employeeRepository.findByUserIdAndDeletedAtIsNull(actorUserId)
                    .map(e -> e.getId())
                    .orElse(null);
        }
        if (serialIds != null && !serialIds.isEmpty()) {
            for (UUID serialId : serialIds) {
                StockMovement movement = new StockMovement();
                movement.setMovementType(type);
                movement.setWarehouseId(warehouseId);
                movement.setProductId(productId);
                movement.setLotId(lotId);
                movement.setSerialId(serialId);
                movement.setFromLocationId(fromLocationId);
                movement.setToLocationId(toLocationId);
                movement.setQty(BigDecimal.ONE);
                movement.setReason(blankToEmpty(reason));
                movement.setReference(reference);
                movement.setDocumentType(documentType);
                movement.setDocumentId(documentId);
                movement.setCreatedByUserId(actorUserId);
                movement.setCreatedByEmployeeId(employeeId);
                movementRepository.save(movement);
            }
            return;
        }
        StockMovement movement = new StockMovement();
        movement.setMovementType(type);
        movement.setWarehouseId(warehouseId);
        movement.setProductId(productId);
        movement.setLotId(lotId);
        movement.setFromLocationId(fromLocationId);
        movement.setToLocationId(toLocationId);
        movement.setQty(qty);
        movement.setReason(blankToEmpty(reason));
        movement.setReference(reference);
        movement.setDocumentType(documentType);
        movement.setDocumentId(documentId);
        movement.setCreatedByUserId(actorUserId);
        movement.setCreatedByEmployeeId(employeeId);
        movementRepository.save(movement);
    }

    private void refreshOccupancy(UUID locationId) {
        List<StockBalance> balances = balanceRepository.findByLocationId(locationId);
        BigDecimal weight = BigDecimal.ZERO;
        BigDecimal volume = BigDecimal.ZERO;
        BigDecimal qty = BigDecimal.ZERO;
        for (StockBalance balance : balances) {
            if (balance.getQtyOnHand().compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            Product product = productRepository.findById(balance.getProductId()).orElse(null);
            if (product == null) {
                continue;
            }
            qty = qty.add(balance.getQtyOnHand());
            if (product.getWeightKg() != null) {
                weight = weight.add(product.getWeightKg().multiply(balance.getQtyOnHand()));
            }
            BigDecimal unitVolume = unitVolumeM3(product);
            if (unitVolume != null) {
                volume = volume.add(unitVolume.multiply(balance.getQtyOnHand()));
            }
        }
        int qtyInt = qty.setScale(0, RoundingMode.HALF_UP).intValue();
        structureService.syncOccupancyFromStock(
                locationId,
                weight.setScale(3, RoundingMode.HALF_UP),
                volume.setScale(6, RoundingMode.HALF_UP),
                Math.max(qtyInt, 0)
        );
    }

    private void refreshAlerts(UUID warehouseId, Product product) {
        BigDecimal onHand = warehouseId == null
                ? balanceRepository.sumOnHandByProduct(product.getId())
                : balanceRepository.sumOnHandByWarehouseAndProduct(warehouseId, product.getId());
        if (onHand == null) {
            onHand = BigDecimal.ZERO;
        }

        if (product.getMinStock() != null && onHand.compareTo(product.getMinStock()) < 0) {
            upsertOpenAlert(
                    StockAlertType.BELOW_MIN,
                    warehouseId,
                    product.getId(),
                    null,
                    "On-hand " + onHand + " is below min stock " + product.getMinStock(),
                    StockAlertSeverity.WARN
            );
        }
        if (product.getMaxStock() != null && onHand.compareTo(product.getMaxStock()) > 0) {
            upsertOpenAlert(
                    StockAlertType.ABOVE_MAX,
                    warehouseId,
                    product.getId(),
                    null,
                    "On-hand " + onHand + " is above max stock " + product.getMaxStock(),
                    StockAlertSeverity.INFO
            );
        }

        LocalDate before = LocalDate.now().plusDays(EXPIRING_DAYS);
        for (StockLot lot : lotRepository.findExpiringBefore(before)) {
            if (!lot.getProductId().equals(product.getId())) {
                continue;
            }
            upsertOpenAlert(
                    StockAlertType.EXPIRING,
                    warehouseId,
                    product.getId(),
                    lot.getId(),
                    "Lot " + lot.getLotCode() + " expires on " + lot.getExpiresOn(),
                    StockAlertSeverity.CRITICAL
            );
        }
    }

    private void upsertOpenAlert(
            StockAlertType type,
            UUID warehouseId,
            UUID productId,
            UUID lotId,
            String message,
            StockAlertSeverity severity
    ) {
        StockAlert existing = lotId == null
                ? alertRepository
                        .findFirstByAlertTypeAndWarehouseIdAndProductIdAndAcknowledgedFalse(
                                type, warehouseId, productId)
                        .orElse(null)
                : alertRepository
                        .findFirstByAlertTypeAndWarehouseIdAndProductIdAndLotIdAndAcknowledgedFalse(
                                type, warehouseId, productId, lotId)
                        .orElse(null);
        if (existing != null) {
            existing.setMessage(message);
            existing.setSeverity(severity);
            alertRepository.save(existing);
            return;
        }
        StockAlert alert = new StockAlert();
        alert.setAlertType(type);
        alert.setWarehouseId(warehouseId);
        alert.setProductId(productId);
        alert.setLotId(lotId);
        alert.setMessage(message);
        alert.setSeverity(severity);
        alert.setAcknowledged(false);
        alertRepository.save(alert);
    }

    private List<UUID> moveSerials(Product product, UUID fromLocationId, UUID toLocationId, BigDecimal qty) {
        if (product.getTrackingMode() != ProductTrackingMode.SERIAL) {
            return List.of();
        }
        List<StockSerial> serials = serialRepository.search(
                null, product.getId(), StockSerialStatus.AVAILABLE, fromLocationId);
        int needed = qty.intValueExact();
        if (serials.size() < needed) {
            String locLabel;
            try {
                StorageLocation loc = structureService.getLocation(fromLocationId);
                locLabel = loc.getCode() == null || loc.getCode().isBlank()
                        ? fromLocationId.toString()
                        : loc.getCode();
            } catch (RuntimeException ignored) {
                locLabel = fromLocationId.toString();
            }
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Not enough AVAILABLE serials for " + product.getSku()
                            + " at " + locLabel + " (need " + needed + ", found " + serials.size() + ")");
        }
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < needed; i++) {
            StockSerial serial = serials.get(i);
            serial.setLocationId(toLocationId);
            serialRepository.save(serial);
            ids.add(serial.getId());
        }
        return ids;
    }

    private StorageLocation requireLocationInWarehouse(UUID locationId, UUID warehouseId) {
        StorageLocation location = structureService.getLocation(locationId);
        if (!location.getWarehouseId().equals(warehouseId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Location does not belong to warehouse");
        }
        return location;
    }

    private void validatePutawayLocation(StorageLocation location) {
        LocationStatus status = location.getStatus();
        String label = location.getCode() == null || location.getCode().isBlank()
                ? location.getId().toString()
                : location.getCode();
        if (status == LocationStatus.INACTIVE || status == LocationStatus.BLOCKED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot put stock on " + status + " location " + label
                            + " — pick an ACTIVE destination bin (or release it in Structure)");
        }
        if (status == LocationStatus.HOLD && !ZoneOpsRules.isSpecialWorkflowType(location.getLocationType())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Location " + label + " is on HOLD. Release it before putaway."
            );
        }
    }

    private UUID resolveLotId(Product product, UUID lotId) {
        if (product.getTrackingMode() == ProductTrackingMode.LOT) {
            if (lotId == null) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "lotId is required for LOT products");
            }
            StockLot lot = lotRepository.findByIdAndDeletedAtIsNull(lotId)
                    .orElseThrow(() -> new ResourceNotFoundException("Lot not found"));
            if (!lot.getProductId().equals(product.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Lot does not belong to product");
            }
            return lot.getId();
        }
        if (lotId != null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "lotId is only allowed for LOT-tracked products");
        }
        return null;
    }

    private static LocalDate resolveExpiresOn(Product product, LocalDate manufacturedOn, LocalDate expiresOn) {
        if (expiresOn != null) {
            return expiresOn;
        }
        if (product.getShelfLifeDays() != null && manufacturedOn != null) {
            return manufacturedOn.plusDays(product.getShelfLifeDays());
        }
        return null;
    }

    private static BigDecimal unitVolumeM3(Product product) {
        if (product.getLengthCm() == null || product.getWidthCm() == null || product.getHeightCm() == null) {
            return null;
        }
        return product.getLengthCm()
                .multiply(product.getWidthCm())
                .multiply(product.getHeightCm())
                .multiply(CM3_TO_M3);
    }

    private static BigDecimal requirePositiveQty(BigDecimal qty) {
        if (qty == null || qty.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qty must be > 0");
        }
        return qty;
    }

    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " is required");
        }
        return value.trim();
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }
}
