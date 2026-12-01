package com.company.application.tms;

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

@Service
public class TmsRequestService {

    private final TmsTransportRequestRepository requestRepository;
    private final TmsShipmentRepository shipmentRepository;
    private final TmsFleetService fleetService;

    public TmsRequestService(
            TmsTransportRequestRepository requestRepository,
            TmsShipmentRepository shipmentRepository,
            TmsFleetService fleetService
    ) {
        this.requestRepository = requestRepository;
        this.shipmentRepository = shipmentRepository;
        this.fleetService = fleetService;
    }

    @Transactional(readOnly = true)
    public List<TmsTransportRequest> search(
            UUID organisationId,
            String q,
            TmsRequestStatus status,
            TmsPriority priority
    ) {
        requireOrg(organisationId);
        return requestRepository.search(organisationId, normalizeQ(q), status, priority);
    }

    @Transactional(readOnly = true)
    public TmsTransportRequest get(UUID id) {
        return requestRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transport request not found"));
    }

    @Transactional(readOnly = true)
    public List<TmsTransportRequest> plan(UUID organisationId, Instant from, Instant to) {
        requireOrg(organisationId);
        if (from == null || to == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to are required");
        }
        if (!to.isAfter(from)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "to must be after from");
        }
        return requestRepository.findPlan(organisationId, from, to);
    }

    @Transactional
    public TmsTransportRequest create(
            UUID organisationId,
            TmsPriority priority,
            String title,
            String notes,
            String reference,
            UUID logisticsRequestId,
            UUID originLocationId,
            UUID destLocationId,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            BigDecimal estimatedWeightKg,
            BigDecimal estimatedVolumeM3,
            Integer estimatedPackages,
            Integer palletCount,
            Boolean hazmat,
            Boolean temperatureControlled,
            String customerName,
            String contactName,
            String contactPhone,
            Instant requestedAt,
            Instant scheduledAt,
            Instant dueAt,
            UUID actorUserId
    ) {
        requireOrg(organisationId);
        requireDistinctLocations(originLocationId, destLocationId);
        if (originLocationId != null) {
            fleetService.getLocation(originLocationId);
        }
        if (destLocationId != null) {
            fleetService.getLocation(destLocationId);
        }
        if (modeId != null) {
            fleetService.getMode(modeId);
        }
        TmsTransportRequest request = new TmsTransportRequest();
        request.setOrganisationId(organisationId);
        String number = nextRequestNumber();
        request.setNumber(number);
        request.setPriority(priority == null ? TmsPriority.NORMAL : priority);
        request.setStatus(TmsRequestStatus.DRAFT);
        request.setTitle(resolveRequestTitle(title, originLocationId, destLocationId));
        request.setNotes(blankToEmpty(notes));
        request.setReference(resolveReference(reference, number));
        request.setLogisticsRequestId(logisticsRequestId);
        request.setOriginLocationId(originLocationId);
        request.setDestLocationId(destLocationId);
        request.setModeId(modeId);
        request.setServiceType(serviceType == null ? TmsServiceType.STANDARD : serviceType);
        String cargo = blankToEmpty(cargoDescription);
        BigDecimal weight = nonNegativeDecimal(estimatedWeightKg, "estimatedWeightKg");
        BigDecimal volume = nonNegativeDecimal(estimatedVolumeM3, "estimatedVolumeM3");
        int pkgs = nonNegativeInt(estimatedPackages, "estimatedPackages", 0);
        int pallets = nonNegativeInt(palletCount, "palletCount", 0);
        requireCargoCapacity(cargo, weight, volume, pkgs, pallets);
        request.setCargoDescription(cargo);
        request.setEstimatedWeightKg(weight);
        request.setEstimatedVolumeM3(volume);
        request.setEstimatedPackages(pkgs);
        request.setPalletCount(pallets);
        request.setHazmat(Boolean.TRUE.equals(hazmat));
        request.setTemperatureControlled(Boolean.TRUE.equals(temperatureControlled));
        request.setCustomerName(blankToEmpty(customerName));
        request.setContactName(blankToEmpty(contactName));
        request.setContactPhone(blankToEmpty(contactPhone));
        request.setRequestedAt(requestedAt);
        request.setScheduledAt(scheduledAt);
        request.setDueAt(dueAt);
        request.setCreatedByUserId(actorUserId);
        return requestRepository.save(request);
    }

    @Transactional
    public TmsTransportRequest updateDraft(
            UUID id,
            TmsPriority priority,
            String title,
            String notes,
            String reference,
            UUID originLocationId,
            UUID destLocationId,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            BigDecimal estimatedWeightKg,
            BigDecimal estimatedVolumeM3,
            Integer estimatedPackages,
            Integer palletCount,
            Boolean hazmat,
            Boolean temperatureControlled,
            String customerName,
            String contactName,
            String contactPhone,
            Instant scheduledAt,
            Instant dueAt
    ) {
        TmsTransportRequest request = get(id);
        requireStatus(request, TmsRequestStatus.DRAFT);
        if (priority != null) {
            request.setPriority(priority);
        }
        UUID effectiveOrigin = originLocationId != null ? originLocationId : request.getOriginLocationId();
        UUID effectiveDest = destLocationId != null ? destLocationId : request.getDestLocationId();
        if (title != null) {
            request.setTitle(title.isBlank()
                    ? resolveRequestTitle(null, effectiveOrigin, effectiveDest)
                    : title.trim());
        }
        if (notes != null) {
            request.setNotes(blankToEmpty(notes));
        }
        if (reference != null) {
            // Keep existing auto reference when blank; never clear once assigned.
            if (!reference.isBlank()) {
                request.setReference(reference.trim());
            } else if (request.getReference() == null || request.getReference().isBlank()) {
                request.setReference(resolveReference(null, request.getNumber()));
            }
        }
        requireDistinctLocations(originLocationId, destLocationId);
        if (originLocationId != null) {
            fleetService.getLocation(originLocationId);
            request.setOriginLocationId(originLocationId);
        }
        if (destLocationId != null) {
            fleetService.getLocation(destLocationId);
            request.setDestLocationId(destLocationId);
        }
        if (modeId != null) {
            fleetService.getMode(modeId);
            request.setModeId(modeId);
        }
        if (serviceType != null) {
            request.setServiceType(serviceType);
        }
        if (cargoDescription != null) {
            request.setCargoDescription(blankToEmpty(cargoDescription));
        }
        if (estimatedWeightKg != null) {
            request.setEstimatedWeightKg(nonNegativeDecimal(estimatedWeightKg, "estimatedWeightKg"));
        }
        if (estimatedVolumeM3 != null) {
            request.setEstimatedVolumeM3(nonNegativeDecimal(estimatedVolumeM3, "estimatedVolumeM3"));
        }
        if (estimatedPackages != null) {
            request.setEstimatedPackages(nonNegativeInt(estimatedPackages, "estimatedPackages", 0));
        }
        if (palletCount != null) {
            request.setPalletCount(nonNegativeInt(palletCount, "palletCount", 0));
        }
        if (hazmat != null) {
            request.setHazmat(hazmat);
        }
        if (temperatureControlled != null) {
            request.setTemperatureControlled(temperatureControlled);
        }
        if (customerName != null) {
            request.setCustomerName(blankToEmpty(customerName));
        }
        if (contactName != null) {
            request.setContactName(blankToEmpty(contactName));
        }
        if (contactPhone != null) {
            request.setContactPhone(blankToEmpty(contactPhone));
        }
        if (scheduledAt != null) {
            request.setScheduledAt(scheduledAt);
        }
        if (dueAt != null) {
            request.setDueAt(dueAt);
        }
        requireCargoCapacity(
                request.getCargoDescription(),
                request.getEstimatedWeightKg(),
                request.getEstimatedVolumeM3(),
                request.getEstimatedPackages(),
                request.getPalletCount());
        return requestRepository.save(request);
    }

    @Transactional
    public TmsTransportRequest submit(UUID id) {
        TmsTransportRequest request = get(id);
        requireStatus(request, TmsRequestStatus.DRAFT);
        requireCargoCapacity(
                request.getCargoDescription(),
                request.getEstimatedWeightKg(),
                request.getEstimatedVolumeM3(),
                request.getEstimatedPackages(),
                request.getPalletCount());
        request.setStatus(TmsRequestStatus.SUBMITTED);
        if (request.getRequestedAt() == null) {
            request.setRequestedAt(Instant.now());
        }
        return requestRepository.save(request);
    }

    @Transactional
    public TmsTransportRequest approve(UUID id) {
        TmsTransportRequest request = get(id);
        requireStatus(request, TmsRequestStatus.SUBMITTED);
        request.setStatus(TmsRequestStatus.APPROVED);
        return requestRepository.save(request);
    }

    @Transactional
    public TmsTransportRequest cancel(UUID id, String reason) {
        TmsTransportRequest request = get(id);
        if (request.getStatus() == TmsRequestStatus.COMPLETED
                || request.getStatus() == TmsRequestStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Terminal requests cannot be cancelled");
        }
        request.setStatus(TmsRequestStatus.CANCELLED);
        if (reason != null) {
            request.setNotes(request.getNotes() + (request.getNotes().isEmpty() ? "" : "\n") + "Cancelled: " + reason);
        }
        return requestRepository.save(request);
    }

    @Transactional
    public void softDelete(UUID id) {
        TmsTransportRequest request = get(id);
        request.setDeletedAt(Instant.now());
        requestRepository.save(request);
    }

    /**
     * Advances request status from shipment lifecycle:
     * APPROVED → IN_PROGRESS when any linked shipment is assigned/in transit;
     * → COMPLETED when every linked shipment is delivered/failed/cancelled.
     */
    @Transactional
    public void syncProgressFromShipments(UUID requestId) {
        if (requestId == null) {
            return;
        }
        TmsTransportRequest request = requestRepository.findByIdAndDeletedAtIsNull(requestId).orElse(null);
        if (request == null) {
            return;
        }
        if (request.getStatus() == TmsRequestStatus.CANCELLED
                || request.getStatus() == TmsRequestStatus.DRAFT
                || request.getStatus() == TmsRequestStatus.SUBMITTED) {
            return;
        }
        List<TmsShipment> shipments = shipmentRepository.findByRequestIdAndDeletedAtIsNull(requestId);
        if (shipments.isEmpty()) {
            return;
        }
        boolean allTerminal = shipments.stream().allMatch(s ->
                s.getStatus() == TmsShipmentStatus.DELIVERED
                        || s.getStatus() == TmsShipmentStatus.FAILED
                        || s.getStatus() == TmsShipmentStatus.CANCELLED);
        if (allTerminal) {
            if (request.getStatus() != TmsRequestStatus.COMPLETED) {
                request.setStatus(TmsRequestStatus.COMPLETED);
                requestRepository.save(request);
            }
            return;
        }
        boolean inOps = shipments.stream().anyMatch(s ->
                s.getStatus() == TmsShipmentStatus.ASSIGNED
                        || s.getStatus() == TmsShipmentStatus.IN_TRANSIT);
        if (inOps && request.getStatus() == TmsRequestStatus.APPROVED) {
            request.setStatus(TmsRequestStatus.IN_PROGRESS);
            requestRepository.save(request);
        }
    }

    private String resolveRequestTitle(String title, UUID originLocationId, UUID destLocationId) {
        if (title != null && !title.isBlank()) {
            return title.trim();
        }
        if (originLocationId != null && destLocationId != null) {
            TmsLocation origin = fleetService.getLocation(originLocationId);
            TmsLocation dest = fleetService.getLocation(destLocationId);
            return locationLabel(origin) + " → " + locationLabel(dest);
        }
        return "Transport request";
    }

    private static String locationLabel(TmsLocation location) {
        if (location.getCode() != null && !location.getCode().isBlank()) {
            return location.getCode().trim();
        }
        if (location.getName() != null && !location.getName().isBlank()) {
            return location.getName().trim();
        }
        return location.getId().toString();
    }

    private String nextRequestNumber() {
        long next = requestRepository.findMaxNumberSequence() + 1;
        return "TTR-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static String resolveReference(String reference, String number) {
        if (reference != null && !reference.isBlank()) {
            return reference.trim();
        }
        return "REF-" + number;
    }

    private static void requireCargoCapacity(
            String cargo,
            BigDecimal weight,
            BigDecimal volume,
            int packages,
            int pallets
    ) {
        if (cargo == null || cargo.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "cargoDescription is required");
        }
        boolean hasQty = (weight != null && weight.signum() > 0)
                || (volume != null && volume.signum() > 0)
                || packages > 0
                || pallets > 0;
        if (!hasQty) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Enter at least one estimate: weight, volume, packages or pallets");
        }
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static void requireStatus(TmsTransportRequest request, TmsRequestStatus expected) {
        if (request.getStatus() != expected) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Request must be in status " + expected + " (current: " + request.getStatus() + ")");
        }
    }

    private static void requireDistinctLocations(UUID origin, UUID dest) {
        if (origin != null && origin.equals(dest)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Origin and destination must differ");
        }
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static BigDecimal nonNegativeDecimal(BigDecimal value, String field) {
        BigDecimal v = value == null ? BigDecimal.ZERO : value;
        if (v.signum() < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
        return v;
    }

    private static int nonNegativeInt(Integer value, String field, int defaultValue) {
        int v = value == null ? defaultValue : value;
        if (v < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
        return v;
    }
}