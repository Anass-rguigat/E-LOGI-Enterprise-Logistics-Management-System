package com.company.application.reception;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.inventory.InventoryCommands.ReceiveCommand;
import com.company.application.inventory.InventoryCommands.ReverseReceiptCommand;
import com.company.application.inventory.InventoryService;
import com.company.application.inventory.StockBalance;
import com.company.application.inventory.StockMovement;
import com.company.application.location.LocationType;
import com.company.application.location.StorageLocation;
import com.company.application.location.WarehouseStructureService;
import com.company.application.product.Product;
import com.company.application.product.ProductService;
import com.company.application.product.ProductTrackingMode;
import com.company.application.warehouse.WarehouseService;

@Service
public class ReceptionService {

    public static final String DOCUMENT_TYPE = "RECEPTION";

    private final ReceptionRepository receptionRepository;
    private final ReceptionLineRepository lineRepository;
    private final ReceptionDocumentRepository documentRepository;
    private final ReceptionDiscrepancyRepository discrepancyRepository;
    private final ExpectedArrivalService expectedArrivalService;
    private final ExpectedArrivalLineRepository expectedArrivalLineRepository;
    private final WarehouseService warehouseService;
    private final WarehouseStructureService structureService;
    private final ProductService productService;
    private final InventoryService inventoryService;

    public ReceptionService(
            ReceptionRepository receptionRepository,
            ReceptionLineRepository lineRepository,
            ReceptionDocumentRepository documentRepository,
            ReceptionDiscrepancyRepository discrepancyRepository,
            ExpectedArrivalService expectedArrivalService,
            ExpectedArrivalLineRepository expectedArrivalLineRepository,
            WarehouseService warehouseService,
            WarehouseStructureService structureService,
            ProductService productService,
            InventoryService inventoryService
    ) {
        this.receptionRepository = receptionRepository;
        this.lineRepository = lineRepository;
        this.documentRepository = documentRepository;
        this.discrepancyRepository = discrepancyRepository;
        this.expectedArrivalService = expectedArrivalService;
        this.expectedArrivalLineRepository = expectedArrivalLineRepository;
        this.warehouseService = warehouseService;
        this.structureService = structureService;
        this.productService = productService;
        this.inventoryService = inventoryService;
    }

    @Transactional(readOnly = true)
    public List<Reception> search(String q, UUID warehouseId, ReceptionStatus status) {
        return receptionRepository.search(normalizeQ(q), warehouseId, status);
    }

    @Transactional(readOnly = true)
    public Reception get(UUID id) {
        return receptionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Reception not found"));
    }

    @Transactional(readOnly = true)
    public List<ReceptionLine> listLines(UUID receptionId) {
        get(receptionId);
        return lineRepository.findByReceptionIdOrderByLineNoAsc(receptionId);
    }

    @Transactional(readOnly = true)
    public List<ReceptionDocument> listDocuments(UUID receptionId) {
        get(receptionId);
        return documentRepository.findByReceptionIdOrderByCreatedAtAsc(receptionId);
    }

    @Transactional(readOnly = true)
    public List<ReceptionDiscrepancy> listDiscrepancies(UUID receptionId) {
        get(receptionId);
        return discrepancyRepository.findByReceptionIdOrderByCreatedAtAsc(receptionId);
    }

    @Transactional(readOnly = true)
    public List<StockMovement> listMovements(UUID receptionId) {
        get(receptionId);
        return inventoryService.listMovementsByDocument(DOCUMENT_TYPE, receptionId);
    }

    @Transactional
    public Reception createBlank(
            UUID warehouseId,
            ReceptionSourceType sourceType,
            UUID fromWarehouseId,
            String externalRef,
            String carrierRef,
            String notes,
            UUID actorUserId
    ) {
        warehouseService.requireActive(warehouseId);
        validateSource(sourceType, fromWarehouseId, warehouseId);
        Reception reception = newHeader(
                warehouseId, sourceType, null, fromWarehouseId, externalRef, carrierRef, notes, actorUserId);
        return receptionRepository.save(reception);
    }

    @Transactional
    public Reception createFromExpectedArrival(
            UUID expectedArrivalId,
            UUID defaultLocationId,
            UUID actorUserId
    ) {
        ExpectedArrival arrival = expectedArrivalService.get(expectedArrivalId);
        if (arrival.getStatus() == ExpectedArrivalStatus.CANCELLED
                || arrival.getStatus() == ExpectedArrivalStatus.CLOSED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Expected arrival is " + arrival.getStatus());
        }
        warehouseService.requireActive(arrival.getWarehouseId());
        if (defaultLocationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "defaultLocationId is required");
        }
        requireLocation(defaultLocationId, arrival.getWarehouseId());

        Reception reception = newHeader(
                arrival.getWarehouseId(),
                arrival.getSourceType(),
                arrival.getId(),
                arrival.getFromWarehouseId(),
                arrival.getExternalRef(),
                arrival.getCarrierRef(),
                arrival.getNotes(),
                actorUserId
        );
        reception = receptionRepository.save(reception);

        List<ExpectedArrivalLine> expectedLines =
                expectedArrivalLineRepository.findByExpectedArrivalIdOrderByCreatedAtAsc(arrival.getId());
        int lineNo = 1;
        for (ExpectedArrivalLine expected : expectedLines) {
            ReceptionLine line = new ReceptionLine();
            line.setReceptionId(reception.getId());
            line.setLineNo(lineNo++);
            line.setProductId(expected.getProductId());
            line.setLocationId(defaultLocationId);
            line.setExpectedArrivalLineId(expected.getId());
            line.setQtyExpected(expected.getQtyExpected());
            line.setQtyReceived(BigDecimal.ZERO);
            line.setQtyRejected(BigDecimal.ZERO);
            line.setQtyDamaged(BigDecimal.ZERO);
            line.setLotCode(expected.getLotHint());
            line.setNotes(expected.getNotes());
            lineRepository.save(line);
        }
        expectedArrivalService.markInProgress(arrival.getId());
        return reception;
    }

    @Transactional
    public Reception updateHeader(
            UUID id,
            String externalRef,
            String carrierRef,
            String notes
    ) {
        Reception reception = get(id);
        requireDraft(reception);
        warehouseService.requireActive(reception.getWarehouseId());
        if (externalRef != null) {
            reception.setExternalRef(blankToNull(externalRef));
        }
        if (carrierRef != null) {
            reception.setCarrierRef(blankToNull(carrierRef));
        }
        if (notes != null) {
            reception.setNotes(blankToEmpty(notes));
        }
        return receptionRepository.save(reception);
    }

    @Transactional
    public ReceptionLine upsertLine(UUID receptionId, LineUpsert input) {
        Reception reception = get(receptionId);
        requireDraft(reception);
        warehouseService.requireActive(reception.getWarehouseId());
        productService.get(input.productId());
        requireLocation(input.locationId(), reception.getWarehouseId());
        if (input.damagedLocationId() != null) {
            StorageLocation damaged = requireLocation(input.damagedLocationId(), reception.getWarehouseId());
            if (damaged.getLocationType() != LocationType.DAMAGED
                    && damaged.getLocationType() != LocationType.QUARANTINE) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "damagedLocationId must be DAMAGED or QUARANTINE type"
                );
            }
        }
        validateQtys(input.qtyReceived(), input.qtyRejected(), input.qtyDamaged());

        ReceptionLine line;
        if (input.lineId() != null) {
            line = lineRepository.findByIdAndReceptionId(input.lineId(), receptionId)
                    .orElseThrow(() -> new ResourceNotFoundException("Reception line not found"));
        } else {
            line = new ReceptionLine();
            line.setReceptionId(receptionId);
            line.setLineNo(lineRepository.findMaxLineNo(receptionId) + 1);
        }
        line.setProductId(input.productId());
        line.setLocationId(input.locationId());
        line.setDamagedLocationId(input.damagedLocationId());
        line.setQtyExpected(input.qtyExpected());
        line.setQtyReceived(nullToZero(input.qtyReceived()));
        line.setQtyRejected(nullToZero(input.qtyRejected()));
        line.setQtyDamaged(nullToZero(input.qtyDamaged()));
        line.setRejectReason(blankToEmpty(input.rejectReason()));
        line.setLotCode(blankToNull(input.lotCode()));
        line.setManufacturedOn(input.manufacturedOn());
        line.setExpiresOn(input.expiresOn());
        line.setSerialCodes(blankToEmpty(input.serialCodes()));
        line.setNotes(blankToEmpty(input.notes()));
        return lineRepository.save(line);
    }

    @Transactional
    public void deleteLine(UUID receptionId, UUID lineId) {
        Reception reception = get(receptionId);
        requireDraft(reception);
        ReceptionLine line = lineRepository.findByIdAndReceptionId(lineId, receptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Reception line not found"));
        lineRepository.delete(line);
    }

    @Transactional
    public ReceptionDocument addDocument(
            UUID receptionId,
            String label,
            UUID fileId,
            String externalUrl,
            String notes
    ) {
        Reception reception = get(receptionId);
        if (reception.getStatus() == ReceptionStatus.CANCELLED
                || reception.getStatus() == ReceptionStatus.POSTED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Cannot attach documents to " + reception.getStatus());
        }
        if (fileId == null && (externalUrl == null || externalUrl.isBlank())
                && (notes == null || notes.isBlank())) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Provide fileId, externalUrl, or notes");
        }
        ReceptionDocument doc = new ReceptionDocument();
        doc.setReceptionId(receptionId);
        doc.setLabel(blankToEmpty(label));
        doc.setFileId(fileId);
        doc.setExternalUrl(blankToNull(externalUrl));
        doc.setNotes(blankToEmpty(notes));
        return documentRepository.save(doc);
    }

    @Transactional
    public Reception validate(UUID id, UUID actorUserId) {
        Reception reception = get(id);
        if (reception.getStatus() != ReceptionStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only DRAFT can be validated");
        }
        warehouseService.requireActive(reception.getWarehouseId());
        List<ReceptionLine> lines = lineRepository.findByReceptionIdOrderByLineNoAsc(id);
        if (lines.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reception has no lines");
        }
        boolean anyQty = lines.stream().anyMatch(l ->
                l.getQtyReceived().compareTo(BigDecimal.ZERO) > 0
                        || l.getQtyRejected().compareTo(BigDecimal.ZERO) > 0
                        || l.getQtyDamaged().compareTo(BigDecimal.ZERO) > 0);
        if (!anyQty) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Enter received, rejected, or damaged quantities");
        }
        for (ReceptionLine line : lines) {
            Product product = productService.get(line.getProductId());
            validateTrackingForPost(product, line);
        }
        discrepancyRepository.deleteByReceptionId(id);
        computeDiscrepancies(reception, lines);
        reception.setStatus(ReceptionStatus.VALIDATED);
        reception.setValidatedAt(Instant.now());
        reception.setValidatedByUserId(actorUserId);
        return receptionRepository.save(reception);
    }

    @Transactional
    public Reception approve(UUID id, UUID actorUserId) {
        Reception reception = get(id);
        if (reception.getStatus() != ReceptionStatus.VALIDATED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only VALIDATED can be approved");
        }
        warehouseService.requireActive(reception.getWarehouseId());
        reception.setStatus(ReceptionStatus.APPROVED);
        reception.setApprovedAt(Instant.now());
        reception.setApprovedByUserId(actorUserId);
        return receptionRepository.save(reception);
    }

    @Transactional
    public Reception post(UUID id, UUID actorUserId) {
        Reception reception = get(id);
        if (reception.getStatus() != ReceptionStatus.APPROVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only APPROVED can be posted");
        }
        warehouseService.requireActive(reception.getWarehouseId());
        List<ReceptionLine> lines = lineRepository.findByReceptionIdOrderByLineNoAsc(id);

        for (ReceptionLine line : lines) {
            Product product = productService.get(line.getProductId());
            BigDecimal goodQty = line.getQtyReceived();
            if (goodQty.compareTo(BigDecimal.ZERO) > 0) {
                StockBalance balance = inventoryService.receive(new ReceiveCommand(
                        reception.getWarehouseId(),
                        line.getLocationId(),
                        line.getProductId(),
                        goodQty,
                        line.getLotCode(),
                        line.getManufacturedOn(),
                        line.getExpiresOn(),
                        parseSerials(line.getSerialCodes()),
                        "Reception post " + reception.getNumber(),
                        reception.getNumber(),
                        actorUserId,
                        DOCUMENT_TYPE,
                        reception.getId()
                ));
                line.setPostedLotId(balance.getLotId());
            }

            BigDecimal damagedQty = line.getQtyDamaged();
            if (damagedQty.compareTo(BigDecimal.ZERO) > 0) {
                UUID damagedLoc = line.getDamagedLocationId();
                if (damagedLoc == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED,
                            "damagedLocationId required when qtyDamaged > 0 on line " + line.getLineNo()
                    );
                }
                String damagedLotCode = null;
                if (product.getTrackingMode() == ProductTrackingMode.LOT) {
                    String base = line.getLotCode() == null || line.getLotCode().isBlank()
                            ? "DMG"
                            : line.getLotCode().trim();
                    damagedLotCode = base + "-DMG";
                }
                StockBalance damagedBalance = inventoryService.receive(new ReceiveCommand(
                        reception.getWarehouseId(),
                        damagedLoc,
                        line.getProductId(),
                        damagedQty,
                        damagedLotCode,
                        line.getManufacturedOn(),
                        line.getExpiresOn(),
                        List.of(),
                        "Reception damaged " + reception.getNumber(),
                        reception.getNumber(),
                        actorUserId,
                        DOCUMENT_TYPE,
                        reception.getId()
                ));
                line.setPostedDamagedLotId(damagedBalance.getLotId());
                inventoryService.block(new com.company.application.inventory.InventoryCommands.BlockCommand(
                        reception.getWarehouseId(),
                        damagedLoc,
                        line.getProductId(),
                        damagedBalance.getLotId(),
                        damagedQty,
                        true,
                        "Damaged on reception " + reception.getNumber(),
                        reception.getNumber(),
                        actorUserId
                ));
            }

            if (line.getExpectedArrivalLineId() != null
                    && goodQty.add(line.getQtyDamaged()).compareTo(BigDecimal.ZERO) > 0) {
                expectedArrivalService.addReceivedQty(
                        line.getExpectedArrivalLineId(),
                        goodQty.add(line.getQtyDamaged())
                );
            }
            lineRepository.save(line);
        }

        reception.setStatus(ReceptionStatus.POSTED);
        reception.setPostedAt(Instant.now());
        reception.setPostedByUserId(actorUserId);
        return receptionRepository.save(reception);
    }

    @Transactional
    public Reception cancel(UUID id, String reason, UUID actorUserId) {
        Reception reception = get(id);
        warehouseService.requireActive(reception.getWarehouseId());
        if (reception.getStatus() == ReceptionStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Already cancelled");
        }

        if (reception.getStatus() == ReceptionStatus.POSTED) {
            List<ReceptionLine> lines = lineRepository.findByReceptionIdOrderByLineNoAsc(id);
            for (ReceptionLine line : lines) {
                BigDecimal goodQty = line.getQtyReceived();
                if (goodQty.compareTo(BigDecimal.ZERO) > 0) {
                    inventoryService.reverseReceipt(new ReverseReceiptCommand(
                            reception.getWarehouseId(),
                            line.getLocationId(),
                            line.getProductId(),
                            line.getPostedLotId(),
                            goodQty,
                            "Reception cancel reverse " + reception.getNumber(),
                            reception.getNumber(),
                            actorUserId,
                            DOCUMENT_TYPE,
                            reception.getId()
                    ));
                }
                BigDecimal damagedQty = line.getQtyDamaged();
                if (damagedQty.compareTo(BigDecimal.ZERO) > 0 && line.getDamagedLocationId() != null) {
                    UUID damagedLotId = line.getPostedDamagedLotId();
                    try {
                        inventoryService.unblock(
                                reception.getWarehouseId(),
                                line.getDamagedLocationId(),
                                line.getProductId(),
                                damagedLotId,
                                damagedQty,
                                true,
                                "Unblock before cancel " + reception.getNumber(),
                                reception.getNumber(),
                                actorUserId
                        );
                    } catch (ApplicationException ignored) {
                        // may already be unblocked
                    }
                    inventoryService.reverseReceipt(new ReverseReceiptCommand(
                            reception.getWarehouseId(),
                            line.getDamagedLocationId(),
                            line.getProductId(),
                            damagedLotId,
                            damagedQty,
                            "Reception cancel damaged reverse " + reception.getNumber(),
                            reception.getNumber(),
                            actorUserId,
                            DOCUMENT_TYPE,
                            reception.getId()
                    ));
                }
                if (line.getExpectedArrivalLineId() != null) {
                    BigDecimal posted = goodQty.add(damagedQty);
                    if (posted.compareTo(BigDecimal.ZERO) > 0) {
                        expectedArrivalService.subtractReceivedQty(line.getExpectedArrivalLineId(), posted);
                    }
                }
            }
        }

        reception.setStatus(ReceptionStatus.CANCELLED);
        reception.setCancelledAt(Instant.now());
        reception.setCancelledByUserId(actorUserId);
        reception.setCancelReason(blankToEmpty(reason));
        return receptionRepository.save(reception);
    }

    private void computeDiscrepancies(Reception reception, List<ReceptionLine> lines) {
        for (ReceptionLine line : lines) {
            BigDecimal counted = line.getQtyReceived().add(line.getQtyRejected()).add(line.getQtyDamaged());
            BigDecimal expected = line.getQtyExpected();
            ReceptionDiscrepancyType type = ReceptionDiscrepancyType.NONE;
            String message = "Counted matches expected";
            if (expected != null) {
                int cmp = counted.compareTo(expected);
                if (cmp > 0) {
                    type = ReceptionDiscrepancyType.OVER;
                    message = "Counted " + counted + " exceeds expected " + expected;
                } else if (cmp < 0) {
                    type = ReceptionDiscrepancyType.SHORT;
                    message = "Counted " + counted + " is short of expected " + expected;
                }
            }
            if (line.getQtyDamaged().compareTo(BigDecimal.ZERO) > 0) {
                type = ReceptionDiscrepancyType.DAMAGED;
                message = "Damaged qty " + line.getQtyDamaged()
                        + (expected != null ? " (expected " + expected + ")" : "");
            }
            line.setDiscrepancyType(type);
            lineRepository.save(line);
            if (type != ReceptionDiscrepancyType.NONE) {
                ReceptionDiscrepancy d = new ReceptionDiscrepancy();
                d.setReceptionId(reception.getId());
                d.setReceptionLineId(line.getId());
                d.setExpectedArrivalLineId(line.getExpectedArrivalLineId());
                d.setDiscrepancyType(type);
                d.setMessage(message);
                discrepancyRepository.save(d);
            }
        }
    }

    private void validateTrackingForPost(Product product, ReceptionLine line) {
        BigDecimal postQty = line.getQtyReceived();
        if (postQty.compareTo(BigDecimal.ZERO) <= 0 && line.getQtyDamaged().compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        if (product.getTrackingMode() == ProductTrackingMode.LOT
                && (line.getLotCode() == null || line.getLotCode().isBlank())
                && postQty.compareTo(BigDecimal.ZERO) > 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "lotCode required for LOT product on line " + line.getLineNo());
        }
        if (product.getTrackingMode() == ProductTrackingMode.SERIAL && postQty.compareTo(BigDecimal.ZERO) > 0) {
            List<String> serials = parseSerials(line.getSerialCodes());
            if (serials.size() != postQty.intValueExact()) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "serial count must equal qtyReceived on line " + line.getLineNo()
                );
            }
        }
    }

    private Reception newHeader(
            UUID warehouseId,
            ReceptionSourceType sourceType,
            UUID expectedArrivalId,
            UUID fromWarehouseId,
            String externalRef,
            String carrierRef,
            String notes,
            UUID actorUserId
    ) {
        Reception reception = new Reception();
        reception.setNumber(nextNumber());
        reception.setWarehouseId(warehouseId);
        reception.setSourceType(sourceType == null ? ReceptionSourceType.EXTERNAL : sourceType);
        reception.setExpectedArrivalId(expectedArrivalId);
        reception.setFromWarehouseId(fromWarehouseId);
        reception.setExternalRef(blankToNull(externalRef));
        reception.setCarrierRef(blankToNull(carrierRef));
        reception.setStatus(ReceptionStatus.DRAFT);
        reception.setNotes(blankToEmpty(notes));
        reception.setCreatedByUserId(actorUserId);
        return reception;
    }

    private void validateSource(ReceptionSourceType sourceType, UUID fromWarehouseId, UUID warehouseId) {
        ReceptionSourceType type = sourceType == null ? ReceptionSourceType.EXTERNAL : sourceType;
        if (type == ReceptionSourceType.INTER_WAREHOUSE) {
            if (fromWarehouseId == null) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "fromWarehouseId is required for INTER_WAREHOUSE");
            }
            if (fromWarehouseId.equals(warehouseId)) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "fromWarehouseId must differ from warehouseId");
            }
            warehouseService.get(fromWarehouseId);
        } else if (fromWarehouseId != null) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "fromWarehouseId is only for INTER_WAREHOUSE");
        }
    }

    private StorageLocation requireLocation(UUID locationId, UUID warehouseId) {
        StorageLocation location = structureService.getLocation(locationId);
        if (!location.getWarehouseId().equals(warehouseId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Location does not belong to warehouse");
        }
        return location;
    }

    private void requireDraft(Reception reception) {
        if (reception.getStatus() != ReceptionStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Reception is not DRAFT");
        }
    }

    private static void validateQtys(BigDecimal received, BigDecimal rejected, BigDecimal damaged) {
        if (received != null && received.compareTo(BigDecimal.ZERO) < 0
                || rejected != null && rejected.compareTo(BigDecimal.ZERO) < 0
                || damaged != null && damaged.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Quantities must be >= 0");
        }
    }

    private String nextNumber() {
        long next = receptionRepository.findMaxNumberSequence() + 1;
        return String.format(Locale.ROOT, "RCP-%05d", next);
    }

    private static List<String> parseSerials(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split("[,\\n]"))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    private static BigDecimal nullToZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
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
            UUID locationId,
            UUID damagedLocationId,
            BigDecimal qtyExpected,
            BigDecimal qtyReceived,
            BigDecimal qtyRejected,
            BigDecimal qtyDamaged,
            String rejectReason,
            String lotCode,
            LocalDate manufacturedOn,
            LocalDate expiresOn,
            String serialCodes,
            String notes
    ) {
    }
}
