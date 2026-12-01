package com.company.application.reception;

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
import com.company.application.product.ProductService;
import com.company.application.warehouse.WarehouseService;

@Service
public class ExpectedArrivalService {

    private final ExpectedArrivalRepository arrivalRepository;
    private final ExpectedArrivalLineRepository lineRepository;
    private final WarehouseService warehouseService;
    private final ProductService productService;

    public ExpectedArrivalService(
            ExpectedArrivalRepository arrivalRepository,
            ExpectedArrivalLineRepository lineRepository,
            WarehouseService warehouseService,
            ProductService productService
    ) {
        this.arrivalRepository = arrivalRepository;
        this.lineRepository = lineRepository;
        this.warehouseService = warehouseService;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public List<ExpectedArrival> search(String q, UUID warehouseId, ExpectedArrivalStatus status) {
        return arrivalRepository.search(normalizeQ(q), warehouseId, status);
    }

    @Transactional(readOnly = true)
    public ExpectedArrival get(UUID id) {
        return arrivalRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Expected arrival not found"));
    }

    @Transactional(readOnly = true)
    public List<ExpectedArrivalLine> listLines(UUID arrivalId) {
        get(arrivalId);
        return lineRepository.findByExpectedArrivalIdOrderByCreatedAtAsc(arrivalId);
    }

    @Transactional
    public ExpectedArrival create(
            UUID warehouseId,
            ReceptionSourceType sourceType,
            UUID fromWarehouseId,
            Instant expectedAt,
            String carrierRef,
            String externalRef,
            String dockHint,
            UUID zoneId,
            String notes,
            List<LineInput> lines
    ) {
        warehouseService.requireActive(warehouseId);
        validateSource(sourceType, fromWarehouseId, warehouseId);

        ExpectedArrival arrival = new ExpectedArrival();
        arrival.setNumber(nextNumber());
        arrival.setWarehouseId(warehouseId);
        arrival.setSourceType(sourceType);
        arrival.setFromWarehouseId(fromWarehouseId);
        arrival.setExpectedAt(expectedAt);
        arrival.setCarrierRef(blankToNull(carrierRef));
        arrival.setExternalRef(blankToNull(externalRef));
        arrival.setDockHint(blankToNull(dockHint));
        arrival.setZoneId(zoneId);
        arrival.setStatus(ExpectedArrivalStatus.PLANNED);
        arrival.setNotes(blankToEmpty(notes));
        arrival = arrivalRepository.save(arrival);

        if (lines != null) {
            for (LineInput line : lines) {
                addLine(arrival.getId(), line.productId(), line.qtyExpected(), line.lotHint(), line.notes());
            }
        }
        return arrival;
    }

    @Transactional
    public ExpectedArrival update(
            UUID id,
            Instant expectedAt,
            String carrierRef,
            String externalRef,
            String dockHint,
            UUID zoneId,
            String notes
    ) {
        ExpectedArrival arrival = get(id);
        requireEditable(arrival);
        warehouseService.requireActive(arrival.getWarehouseId());
        if (expectedAt != null) {
            arrival.setExpectedAt(expectedAt);
        }
        if (carrierRef != null) {
            arrival.setCarrierRef(blankToNull(carrierRef));
        }
        if (externalRef != null) {
            arrival.setExternalRef(blankToNull(externalRef));
        }
        if (dockHint != null) {
            arrival.setDockHint(blankToNull(dockHint));
        }
        if (zoneId != null) {
            arrival.setZoneId(zoneId);
        }
        if (notes != null) {
            arrival.setNotes(blankToEmpty(notes));
        }
        return arrivalRepository.save(arrival);
    }

    @Transactional
    public ExpectedArrivalLine addLine(
            UUID arrivalId,
            UUID productId,
            BigDecimal qtyExpected,
            String lotHint,
            String notes
    ) {
        ExpectedArrival arrival = get(arrivalId);
        requireEditable(arrival);
        productService.get(productId);
        if (qtyExpected == null || qtyExpected.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qtyExpected must be > 0");
        }
        ExpectedArrivalLine line = new ExpectedArrivalLine();
        line.setExpectedArrivalId(arrivalId);
        line.setProductId(productId);
        line.setQtyExpected(qtyExpected);
        line.setQtyReceived(BigDecimal.ZERO);
        line.setLotHint(blankToNull(lotHint));
        line.setNotes(blankToEmpty(notes));
        return lineRepository.save(line);
    }

    @Transactional
    public void cancel(UUID id) {
        ExpectedArrival arrival = get(id);
        if (arrival.getStatus() == ExpectedArrivalStatus.CLOSED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot cancel a closed arrival");
        }
        arrival.setStatus(ExpectedArrivalStatus.CANCELLED);
        arrivalRepository.save(arrival);
    }

    @Transactional
    public void markInProgress(UUID id) {
        ExpectedArrival arrival = get(id);
        if (arrival.getStatus() == ExpectedArrivalStatus.PLANNED) {
            arrival.setStatus(ExpectedArrivalStatus.IN_PROGRESS);
            arrivalRepository.save(arrival);
        }
    }

    @Transactional
    public void addReceivedQty(UUID lineId, BigDecimal qty) {
        ExpectedArrivalLine line = lineRepository.findById(lineId)
                .orElseThrow(() -> new ResourceNotFoundException("Expected arrival line not found"));
        line.setQtyReceived(line.getQtyReceived().add(qty));
        lineRepository.save(line);
        refreshClosed(line.getExpectedArrivalId());
    }

    @Transactional
    public void subtractReceivedQty(UUID lineId, BigDecimal qty) {
        ExpectedArrivalLine line = lineRepository.findById(lineId)
                .orElseThrow(() -> new ResourceNotFoundException("Expected arrival line not found"));
        BigDecimal next = line.getQtyReceived().subtract(qty);
        if (next.compareTo(BigDecimal.ZERO) < 0) {
            next = BigDecimal.ZERO;
        }
        line.setQtyReceived(next);
        lineRepository.save(line);
        ExpectedArrival arrival = get(line.getExpectedArrivalId());
        if (arrival.getStatus() == ExpectedArrivalStatus.CLOSED) {
            arrival.setStatus(ExpectedArrivalStatus.IN_PROGRESS);
            arrivalRepository.save(arrival);
        }
    }

    private void refreshClosed(UUID arrivalId) {
        ExpectedArrival arrival = get(arrivalId);
        List<ExpectedArrivalLine> lines = lineRepository.findByExpectedArrivalIdOrderByCreatedAtAsc(arrivalId);
        if (lines.isEmpty()) {
            return;
        }
        boolean allDone = lines.stream()
                .allMatch(l -> l.getQtyReceived().compareTo(l.getQtyExpected()) >= 0);
        if (allDone) {
            arrival.setStatus(ExpectedArrivalStatus.CLOSED);
            arrivalRepository.save(arrival);
        } else if (arrival.getStatus() == ExpectedArrivalStatus.PLANNED) {
            arrival.setStatus(ExpectedArrivalStatus.IN_PROGRESS);
            arrivalRepository.save(arrival);
        }
    }

    private void validateSource(ReceptionSourceType sourceType, UUID fromWarehouseId, UUID warehouseId) {
        if (sourceType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "sourceType is required");
        }
        if (sourceType == ReceptionSourceType.INTER_WAREHOUSE) {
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

    private void requireEditable(ExpectedArrival arrival) {
        if (arrival.getStatus() == ExpectedArrivalStatus.CANCELLED
                || arrival.getStatus() == ExpectedArrivalStatus.CLOSED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED, "Expected arrival is " + arrival.getStatus());
        }
    }

    private String nextNumber() {
        long next = arrivalRepository.findMaxNumberSequence() + 1;
        return String.format(Locale.ROOT, "EA-%05d", next);
    }

    public record LineInput(UUID productId, BigDecimal qtyExpected, String lotHint, String notes) {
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
}
