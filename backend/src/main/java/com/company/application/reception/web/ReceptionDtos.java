package com.company.application.reception.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

import com.company.application.reception.ExpectedArrival;
import com.company.application.reception.ExpectedArrivalLine;
import com.company.application.reception.ExpectedArrivalStatus;
import com.company.application.reception.Reception;
import com.company.application.reception.ReceptionDiscrepancy;
import com.company.application.reception.ReceptionDiscrepancyType;
import com.company.application.reception.ReceptionDocument;
import com.company.application.reception.ReceptionLine;
import com.company.application.reception.ReceptionSourceType;
import com.company.application.reception.ReceptionStatus;

public final class ReceptionDtos {

    private ReceptionDtos() {
    }

    public record ExpectedArrivalLineRequest(
            @NotNull UUID productId,
            @NotNull BigDecimal qtyExpected,
            String lotHint,
            String notes
    ) {
    }

    public record ExpectedArrivalCreateRequest(
            @NotNull UUID warehouseId,
            @NotNull ReceptionSourceType sourceType,
            UUID fromWarehouseId,
            Instant expectedAt,
            String carrierRef,
            String externalRef,
            String dockHint,
            UUID zoneId,
            String notes,
            List<ExpectedArrivalLineRequest> lines
    ) {
    }

    public record ExpectedArrivalUpdateRequest(
            Instant expectedAt,
            String carrierRef,
            String externalRef,
            String dockHint,
            UUID zoneId,
            String notes
    ) {
    }

    public record ExpectedArrivalLineResponse(
            UUID id,
            UUID expectedArrivalId,
            UUID productId,
            BigDecimal qtyExpected,
            BigDecimal qtyReceived,
            String lotHint,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ExpectedArrivalLineResponse from(ExpectedArrivalLine l) {
            return new ExpectedArrivalLineResponse(
                    l.getId(), l.getExpectedArrivalId(), l.getProductId(),
                    l.getQtyExpected(), l.getQtyReceived(), l.getLotHint(), l.getNotes(),
                    l.getCreatedAt(), l.getUpdatedAt());
        }
    }

    public record ExpectedArrivalResponse(
            UUID id,
            String number,
            UUID warehouseId,
            ReceptionSourceType sourceType,
            UUID fromWarehouseId,
            Instant expectedAt,
            String carrierRef,
            String externalRef,
            String dockHint,
            UUID zoneId,
            ExpectedArrivalStatus status,
            String notes,
            Instant createdAt,
            Instant updatedAt,
            List<ExpectedArrivalLineResponse> lines
    ) {
        public static ExpectedArrivalResponse from(ExpectedArrival e, List<ExpectedArrivalLine> lines) {
            return new ExpectedArrivalResponse(
                    e.getId(), e.getNumber(), e.getWarehouseId(), e.getSourceType(),
                    e.getFromWarehouseId(), e.getExpectedAt(), e.getCarrierRef(), e.getExternalRef(),
                    e.getDockHint(), e.getZoneId(), e.getStatus(), e.getNotes(),
                    e.getCreatedAt(), e.getUpdatedAt(),
                    lines == null ? List.of() : lines.stream().map(ExpectedArrivalLineResponse::from).toList()
            );
        }
    }

    public record ReceptionCreateRequest(
            @NotNull UUID warehouseId,
            ReceptionSourceType sourceType,
            UUID fromWarehouseId,
            UUID expectedArrivalId,
            UUID defaultLocationId,
            String externalRef,
            String carrierRef,
            String notes
    ) {
    }

    public record ReceptionUpdateRequest(
            String externalRef,
            String carrierRef,
            String notes
    ) {
    }

    public record ReceptionLineRequest(
            UUID lineId,
            @NotNull UUID productId,
            @NotNull UUID locationId,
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

    public record ReceptionDocumentRequest(
            String label,
            UUID fileId,
            String externalUrl,
            String notes
    ) {
    }

    public record CancelRequest(String reason) {
    }

    public record ReceptionLineResponse(
            UUID id,
            UUID receptionId,
            int lineNo,
            UUID productId,
            UUID locationId,
            UUID damagedLocationId,
            UUID expectedArrivalLineId,
            BigDecimal qtyExpected,
            BigDecimal qtyReceived,
            BigDecimal qtyRejected,
            BigDecimal qtyDamaged,
            String rejectReason,
            String lotCode,
            LocalDate manufacturedOn,
            LocalDate expiresOn,
            String serialCodes,
            ReceptionDiscrepancyType discrepancyType,
            String notes,
            UUID postedLotId,
            UUID postedDamagedLotId,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ReceptionLineResponse from(ReceptionLine l) {
            return new ReceptionLineResponse(
                    l.getId(), l.getReceptionId(), l.getLineNo(), l.getProductId(),
                    l.getLocationId(), l.getDamagedLocationId(), l.getExpectedArrivalLineId(),
                    l.getQtyExpected(), l.getQtyReceived(), l.getQtyRejected(), l.getQtyDamaged(),
                    l.getRejectReason(), l.getLotCode(), l.getManufacturedOn(), l.getExpiresOn(),
                    l.getSerialCodes(), l.getDiscrepancyType(), l.getNotes(),
                    l.getPostedLotId(), l.getPostedDamagedLotId(),
                    l.getCreatedAt(), l.getUpdatedAt()
            );
        }
    }

    public record ReceptionDocumentResponse(
            UUID id,
            UUID receptionId,
            String label,
            UUID fileId,
            String externalUrl,
            String notes,
            Instant createdAt
    ) {
        public static ReceptionDocumentResponse from(ReceptionDocument d) {
            return new ReceptionDocumentResponse(
                    d.getId(), d.getReceptionId(), d.getLabel(), d.getFileId(),
                    d.getExternalUrl(), d.getNotes(), d.getCreatedAt());
        }
    }

    public record ReceptionDiscrepancyResponse(
            UUID id,
            UUID receptionId,
            UUID receptionLineId,
            UUID expectedArrivalLineId,
            ReceptionDiscrepancyType discrepancyType,
            String message,
            String resolutionNotes,
            Instant createdAt
    ) {
        public static ReceptionDiscrepancyResponse from(ReceptionDiscrepancy d) {
            return new ReceptionDiscrepancyResponse(
                    d.getId(), d.getReceptionId(), d.getReceptionLineId(),
                    d.getExpectedArrivalLineId(), d.getDiscrepancyType(),
                    d.getMessage(), d.getResolutionNotes(), d.getCreatedAt());
        }
    }

    public record ReceptionResponse(
            UUID id,
            String number,
            UUID warehouseId,
            ReceptionSourceType sourceType,
            UUID expectedArrivalId,
            UUID fromWarehouseId,
            String externalRef,
            String carrierRef,
            ReceptionStatus status,
            String notes,
            Instant validatedAt,
            UUID validatedByUserId,
            Instant approvedAt,
            UUID approvedByUserId,
            Instant postedAt,
            UUID postedByUserId,
            Instant cancelledAt,
            UUID cancelledByUserId,
            String cancelReason,
            UUID createdByUserId,
            Instant createdAt,
            Instant updatedAt,
            List<ReceptionLineResponse> lines,
            List<ReceptionDocumentResponse> documents,
            List<ReceptionDiscrepancyResponse> discrepancies
    ) {
        public static ReceptionResponse from(
                Reception r,
                List<ReceptionLine> lines,
                List<ReceptionDocument> documents,
                List<ReceptionDiscrepancy> discrepancies
        ) {
            return new ReceptionResponse(
                    r.getId(), r.getNumber(), r.getWarehouseId(), r.getSourceType(),
                    r.getExpectedArrivalId(), r.getFromWarehouseId(), r.getExternalRef(),
                    r.getCarrierRef(), r.getStatus(), r.getNotes(),
                    r.getValidatedAt(), r.getValidatedByUserId(),
                    r.getApprovedAt(), r.getApprovedByUserId(),
                    r.getPostedAt(), r.getPostedByUserId(),
                    r.getCancelledAt(), r.getCancelledByUserId(), r.getCancelReason(),
                    r.getCreatedByUserId(), r.getCreatedAt(), r.getUpdatedAt(),
                    lines == null ? List.of() : lines.stream().map(ReceptionLineResponse::from).toList(),
                    documents == null ? List.of() : documents.stream().map(ReceptionDocumentResponse::from).toList(),
                    discrepancies == null ? List.of()
                            : discrepancies.stream().map(ReceptionDiscrepancyResponse::from).toList()
            );
        }
    }
}
