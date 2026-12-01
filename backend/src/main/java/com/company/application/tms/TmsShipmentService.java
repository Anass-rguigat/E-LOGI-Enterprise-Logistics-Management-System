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
public class TmsShipmentService {

    private final TmsShipmentRepository shipmentRepository;
    private final TmsShipmentGroupRepository groupRepository;
    private final TmsRequestService requestService;
    private final TmsFleetService fleetService;

    public TmsShipmentService(
            TmsShipmentRepository shipmentRepository,
            TmsShipmentGroupRepository groupRepository,
            TmsRequestService requestService,
            TmsFleetService fleetService
    ) {
        this.shipmentRepository = shipmentRepository;
        this.groupRepository = groupRepository;
        this.requestService = requestService;
        this.fleetService = fleetService;
    }

    @Transactional(readOnly = true)
    public List<TmsShipment> search(
            UUID organisationId,
            String q,
            TmsShipmentStatus status,
            UUID requestId,
            UUID groupId
    ) {
        requireOrg(organisationId);
        return shipmentRepository.search(organisationId, normalizeQ(q), status, requestId, groupId);
    }

    @Transactional(readOnly = true)
    public TmsShipment get(UUID id) {
        return shipmentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Shipment not found"));
    }

    @Transactional(readOnly = true)
    public List<TmsShipmentGroup> searchGroups(UUID organisationId, String q) {
        requireOrg(organisationId);
        return groupRepository.search(organisationId, normalizeQ(q));
    }

    @Transactional(readOnly = true)
    public TmsShipmentGroup getGroup(UUID id) {
        return groupRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Shipment group not found"));
    }

    @Transactional
    public TmsShipment create(
            UUID organisationId,
            UUID requestId,
            String title,
            String notes,
            UUID originLocationId,
            UUID destLocationId,
            BigDecimal weightKg,
            BigDecimal volumeM3,
            Integer packageCount,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            Integer palletCount,
            Boolean hazmat,
            BigDecimal temperatureMinC,
            BigDecimal temperatureMaxC,
            String customerReference,
            String specialInstructions,
            Instant pickupWindowStart,
            Instant pickupWindowEnd,
            Instant deliveryWindowStart,
            Instant deliveryWindowEnd,
            BigDecimal declaredValue
    ) {
        requireOrg(organisationId);
        if (originLocationId == null || destLocationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "origin and destination are required");
        }
        if (originLocationId.equals(destLocationId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Origin and destination must differ");
        }
        fleetService.getLocation(originLocationId);
        fleetService.getLocation(destLocationId);

        TmsTransportRequest linkedRequest = null;
        if (requestId != null) {
            linkedRequest = requestService.get(requestId);
            if (!organisationId.equals(linkedRequest.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Request organisation mismatch");
            }
        }

        UUID effectiveModeId = modeId != null ? modeId : (linkedRequest != null ? linkedRequest.getModeId() : null);
        if (effectiveModeId != null) {
            fleetService.getMode(effectiveModeId);
        }

        TmsServiceType effectiveServiceType = serviceType != null
                ? serviceType
                : (linkedRequest != null ? linkedRequest.getServiceType() : TmsServiceType.STANDARD);

        String effectiveCargo = cargoDescription != null
                ? blankToEmpty(cargoDescription)
                : (linkedRequest != null ? linkedRequest.getCargoDescription() : "");
        if (effectiveCargo.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "cargoDescription is required");
        }

        BigDecimal effectiveWeight = weightKg != null
                ? weightKg
                : (linkedRequest != null ? linkedRequest.getEstimatedWeightKg() : BigDecimal.ZERO);
        BigDecimal effectiveVolume = volumeM3 != null
                ? volumeM3
                : (linkedRequest != null ? linkedRequest.getEstimatedVolumeM3() : BigDecimal.ZERO);

        int packages;
        if (packageCount != null) {
            packages = packageCount;
        } else if (linkedRequest != null && linkedRequest.getEstimatedPackages() > 0) {
            packages = linkedRequest.getEstimatedPackages();
        } else {
            packages = 1;
        }
        if (packages <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "packageCount must be > 0");
        }

        int effectivePallets = palletCount != null
                ? nonNegativeInt(palletCount, "palletCount", 0)
                : (linkedRequest != null ? linkedRequest.getPalletCount() : 0);

        BigDecimal weightValue = nonNegativeDecimal(effectiveWeight, "weightKg");
        BigDecimal volumeValue = nonNegativeDecimal(effectiveVolume, "volumeM3");
        if (weightValue.signum() <= 0 && volumeValue.signum() <= 0 && effectivePallets <= 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Provide weight, volume or pallets so the shipment is not empty");
        }

        boolean effectiveHazmat = hazmat != null
                ? hazmat
                : (linkedRequest != null && linkedRequest.isHazmat());

        String effectiveNotes = notes != null
                ? blankToEmpty(notes)
                : (linkedRequest != null ? blankToEmpty(linkedRequest.getNotes()) : "");

        String effectiveInstructions = specialInstructions != null
                ? blankToEmpty(specialInstructions)
                : (linkedRequest != null && linkedRequest.isTemperatureControlled()
                        ? "Temperature controlled cargo"
                        : "");

        Instant effectivePickupStart = pickupWindowStart != null
                ? pickupWindowStart
                : (linkedRequest != null ? linkedRequest.getScheduledAt() : null);
        Instant effectivePickupEnd = pickupWindowEnd;
        Instant effectiveDeliveryStart = deliveryWindowStart;
        Instant effectiveDeliveryEnd = deliveryWindowEnd != null
                ? deliveryWindowEnd
                : (linkedRequest != null ? linkedRequest.getDueAt() : null);

        String number = nextShipmentNumber();
        TmsShipment shipment = new TmsShipment();
        shipment.setOrganisationId(organisationId);
        shipment.setNumber(number);
        shipment.setRequestId(requestId);
        shipment.setStatus(TmsShipmentStatus.DRAFT);
        shipment.setTitle(resolveShipmentTitle(title, originLocationId, destLocationId));
        shipment.setNotes(effectiveNotes);
        shipment.setOriginLocationId(originLocationId);
        shipment.setDestLocationId(destLocationId);
        shipment.setWeightKg(weightValue);
        shipment.setVolumeM3(volumeValue);
        shipment.setPackageCount(packages);
        shipment.setModeId(effectiveModeId);
        shipment.setServiceType(effectiveServiceType);
        shipment.setCargoDescription(effectiveCargo);
        shipment.setPalletCount(effectivePallets);
        shipment.setHazmat(effectiveHazmat);
        shipment.setTemperatureMinC(temperatureMinC);
        shipment.setTemperatureMaxC(temperatureMaxC);
        shipment.setCustomerReference(resolveCustomerReference(
                customerReference,
                number,
                linkedRequest == null ? null : linkedRequest.getReference()));
        shipment.setSpecialInstructions(effectiveInstructions);
        shipment.setPickupWindowStart(effectivePickupStart);
        shipment.setPickupWindowEnd(effectivePickupEnd);
        shipment.setDeliveryWindowStart(effectiveDeliveryStart);
        shipment.setDeliveryWindowEnd(effectiveDeliveryEnd);
        shipment.setDeclaredValue(nonNegativeDecimal(declaredValue, "declaredValue"));
        return shipmentRepository.save(shipment);
    }

    @Transactional
    public TmsShipment update(
            UUID id,
            String title,
            String notes,
            UUID originLocationId,
            UUID destLocationId,
            BigDecimal weightKg,
            BigDecimal volumeM3,
            Integer packageCount,
            UUID modeId,
            TmsServiceType serviceType,
            String cargoDescription,
            Integer palletCount,
            Boolean hazmat,
            BigDecimal temperatureMinC,
            BigDecimal temperatureMaxC,
            String customerReference,
            String specialInstructions,
            Instant pickupWindowStart,
            Instant pickupWindowEnd,
            Instant deliveryWindowStart,
            Instant deliveryWindowEnd,
            BigDecimal declaredValue
    ) {
        TmsShipment shipment = get(id);
        if (shipment.getStatus() != TmsShipmentStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only draft shipments can be updated");
        }
        UUID effectiveOrigin = originLocationId != null ? originLocationId : shipment.getOriginLocationId();
        UUID effectiveDest = destLocationId != null ? destLocationId : shipment.getDestLocationId();
        if (title != null) {
            shipment.setTitle(title.isBlank()
                    ? resolveShipmentTitle(null, effectiveOrigin, effectiveDest)
                    : title.trim());
        }
        if (notes != null) {
            shipment.setNotes(blankToEmpty(notes));
        }
        if (originLocationId != null) {
            fleetService.getLocation(originLocationId);
            shipment.setOriginLocationId(originLocationId);
        }
        if (destLocationId != null) {
            fleetService.getLocation(destLocationId);
            shipment.setDestLocationId(destLocationId);
        }
        if (originLocationId != null && destLocationId != null && originLocationId.equals(destLocationId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Origin and destination must differ");
        }
        if (weightKg != null) {
            shipment.setWeightKg(nonNegativeDecimal(weightKg, "weightKg"));
        }
        if (volumeM3 != null) {
            shipment.setVolumeM3(nonNegativeDecimal(volumeM3, "volumeM3"));
        }
        if (packageCount != null) {
            if (packageCount <= 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "packageCount must be > 0");
            }
            shipment.setPackageCount(packageCount);
        }
        if (modeId != null) {
            fleetService.getMode(modeId);
            shipment.setModeId(modeId);
        }
        if (serviceType != null) {
            shipment.setServiceType(serviceType);
        }
        if (cargoDescription != null) {
            shipment.setCargoDescription(blankToEmpty(cargoDescription));
        }
        if (palletCount != null) {
            shipment.setPalletCount(nonNegativeInt(palletCount, "palletCount", 0));
        }
        if (hazmat != null) {
            shipment.setHazmat(hazmat);
        }
        if (temperatureMinC != null) {
            shipment.setTemperatureMinC(temperatureMinC);
        }
        if (temperatureMaxC != null) {
            shipment.setTemperatureMaxC(temperatureMaxC);
        }
        if (customerReference != null) {
            if (!customerReference.isBlank()) {
                shipment.setCustomerReference(customerReference.trim());
            } else if (shipment.getCustomerReference() == null || shipment.getCustomerReference().isBlank()) {
                shipment.setCustomerReference(resolveCustomerReference(null, shipment.getNumber(), null));
            }
        }
        if (specialInstructions != null) {
            shipment.setSpecialInstructions(blankToEmpty(specialInstructions));
        }
        if (pickupWindowStart != null) {
            shipment.setPickupWindowStart(pickupWindowStart);
        }
        if (pickupWindowEnd != null) {
            shipment.setPickupWindowEnd(pickupWindowEnd);
        }
        if (deliveryWindowStart != null) {
            shipment.setDeliveryWindowStart(deliveryWindowStart);
        }
        if (deliveryWindowEnd != null) {
            shipment.setDeliveryWindowEnd(deliveryWindowEnd);
        }
        if (declaredValue != null) {
            shipment.setDeclaredValue(nonNegativeDecimal(declaredValue, "declaredValue"));
        }
        requireShipmentCargo(shipment);
        return shipmentRepository.save(shipment);
    }

    @Transactional
    public TmsShipment markReady(UUID id) {
        TmsShipment shipment = get(id);
        if (shipment.getStatus() != TmsShipmentStatus.DRAFT) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only draft shipments can be marked ready");
        }
        requireShipmentCargo(shipment);
        shipment.setStatus(TmsShipmentStatus.READY);
        return shipmentRepository.save(shipment);
    }

    @Transactional
    public TmsShipmentGroup createGroup(UUID organisationId, String name, String notes, String code) {
        requireOrg(organisationId);
        // Code is always system-assigned (GRP-#####); client-supplied values are ignored.
        String c = nextGroupCode();
        TmsShipmentGroup group = new TmsShipmentGroup();
        group.setOrganisationId(organisationId);
        group.setCode(c);
        group.setName(requireName(name));
        group.setNotes(blankToEmpty(notes));
        return groupRepository.save(group);
    }

    @Transactional
    public TmsShipmentGroup updateGroup(UUID id, String name, String notes, String code) {
        TmsShipmentGroup group = getGroup(id);
        if (name != null && !name.isBlank()) {
            group.setName(requireName(name));
        }
        if (notes != null) {
            group.setNotes(blankToEmpty(notes));
        }
        // Group code is immutable after creation.
        return groupRepository.save(group);
    }

    @Transactional
    public void softDeleteGroup(UUID id) {
        TmsShipmentGroup group = getGroup(id);
        List<TmsShipment> linked = shipmentRepository.findByGroupIdAndDeletedAtIsNull(id);
        for (TmsShipment shipment : linked) {
            shipment.setGroupId(null);
            if (shipment.getStatus() == TmsShipmentStatus.GROUPED) {
                shipment.setStatus(TmsShipmentStatus.READY);
            }
            shipmentRepository.save(shipment);
        }
        group.setDeletedAt(Instant.now());
        groupRepository.save(group);
    }

    @Transactional(readOnly = true)
    public long countShipmentsInGroup(UUID groupId) {
        return shipmentRepository.findByGroupIdAndDeletedAtIsNull(groupId).size();
    }

    @Transactional
    public TmsShipment assignToGroup(UUID shipmentId, UUID groupId) {
        TmsShipment shipment = get(shipmentId);
        TmsShipmentGroup group = getGroup(groupId);
        if (!shipment.getOrganisationId().equals(group.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        if (shipment.getStatus() != TmsShipmentStatus.READY && shipment.getStatus() != TmsShipmentStatus.GROUPED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Shipment must be ready to group");
        }
        shipment.setGroupId(groupId);
        shipment.setStatus(TmsShipmentStatus.GROUPED);
        return shipmentRepository.save(shipment);
    }

    @Transactional
    public TmsShipment ungroup(UUID shipmentId) {
        TmsShipment shipment = get(shipmentId);
        if (shipment.getGroupId() == null) {
            return shipment;
        }
        shipment.setGroupId(null);
        if (shipment.getStatus() == TmsShipmentStatus.GROUPED) {
            shipment.setStatus(TmsShipmentStatus.READY);
        }
        return shipmentRepository.save(shipment);
    }

    @Transactional
    public TmsShipment cancel(UUID id, String reason) {
        TmsShipment shipment = get(id);
        if (shipment.getStatus() == TmsShipmentStatus.DELIVERED
                || shipment.getStatus() == TmsShipmentStatus.CANCELLED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Terminal shipments cannot be cancelled");
        }
        shipment.setStatus(TmsShipmentStatus.CANCELLED);
        if (reason != null) {
            shipment.setNotes(shipment.getNotes() + (shipment.getNotes().isEmpty() ? "" : "\n") + "Cancelled: " + reason);
        }
        return shipmentRepository.save(shipment);
    }

    @Transactional
    public void softDelete(UUID id) {
        TmsShipment shipment = get(id);
        shipment.setDeletedAt(Instant.now());
        shipmentRepository.save(shipment);
    }

    private String resolveShipmentTitle(String title, UUID originLocationId, UUID destLocationId) {
        if (title != null && !title.isBlank()) {
            return title.trim();
        }
        TmsLocation origin = fleetService.getLocation(originLocationId);
        TmsLocation dest = fleetService.getLocation(destLocationId);
        return locationLabel(origin) + " → " + locationLabel(dest);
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

    private String nextShipmentNumber() {
        long next = shipmentRepository.findMaxNumberSequence() + 1;
        return "SHP-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static String resolveCustomerReference(String customerReference, String number, String requestReference) {
        if (customerReference != null && !customerReference.isBlank()) {
            return customerReference.trim();
        }
        if (requestReference != null && !requestReference.isBlank()) {
            return requestReference.trim();
        }
        return "REF-" + number;
    }

    private static void requireShipmentCargo(TmsShipment shipment) {
        if (shipment.getCargoDescription() == null || shipment.getCargoDescription().isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "cargoDescription is required");
        }
        boolean hasQty = (shipment.getWeightKg() != null && shipment.getWeightKg().signum() > 0)
                || (shipment.getVolumeM3() != null && shipment.getVolumeM3().signum() > 0)
                || shipment.getPalletCount() > 0;
        if (!hasQty) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Provide weight, volume or pallets so the shipment is not empty");
        }
    }

    private String nextGroupCode() {
        long next = groupRepository.findMaxCodeSequence() + 1;
        return "GRP-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
        }
        return name.trim();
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