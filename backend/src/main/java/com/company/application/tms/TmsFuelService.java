package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.tms.web.TmsDtos.FuelConsumptionReportResponse;
import com.company.application.tms.web.TmsDtos.FuelVehicleReportRow;

@Service
public class TmsFuelService {

    private static final BigDecimal ABNORMAL_FACTOR = new BigDecimal("1.25");

    private final TmsFuelRecordRepository fuelRecordRepository;
    private final TmsFleetService fleetService;
    private final TmsVehicleRepository vehicleRepository;

    public TmsFuelService(
            TmsFuelRecordRepository fuelRecordRepository,
            TmsFleetService fleetService,
            TmsVehicleRepository vehicleRepository
    ) {
        this.fuelRecordRepository = fuelRecordRepository;
        this.fleetService = fleetService;
        this.vehicleRepository = vehicleRepository;
    }

    @Transactional(readOnly = true)
    public List<TmsFuelRecord> search(
            UUID organisationId,
            UUID vehicleId,
            boolean abnormalOnly,
            Instant from,
            Instant to
    ) {
        requireOrg(organisationId);
        Instant fromBound = from == null ? Instant.EPOCH : from;
        Instant toBound = to == null ? Instant.parse("9999-12-31T00:00:00Z") : to;
        UUID vehicleFilter = vehicleId == null ? new UUID(0L, 0L) : vehicleId;
        return fuelRecordRepository.search(
                organisationId,
                vehicleId != null,
                vehicleFilter,
                abnormalOnly,
                fromBound,
                toBound
        );
    }

    @Transactional(readOnly = true)
    public TmsFuelRecord get(UUID id) {
        return fuelRecordRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Fuel record not found"));
    }

    @Transactional
    public TmsFuelRecord create(
            UUID organisationId,
            UUID vehicleId,
            UUID driverId,
            Instant fueledAt,
            BigDecimal quantityL,
            BigDecimal unitPrice,
            String currency,
            BigDecimal odometerKm,
            TmsFuelType fuelType,
            String stationName,
            Boolean fullTank,
            String notes
    ) {
        requireOrg(organisationId);
        TmsVehicle vehicle = fleetService.getVehicle(vehicleId);
        if (!organisationId.equals(vehicle.getOrganisationId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
        }
        if (driverId != null) {
            TmsDriver driver = fleetService.getDriver(driverId);
            if (!organisationId.equals(driver.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
            }
        }
        BigDecimal qty = requirePositive(quantityL, "quantityL");
        BigDecimal price = nonNegative(unitPrice == null ? BigDecimal.ZERO : unitPrice, "unitPrice");
        BigDecimal odo = nonNegative(odometerKm, "odometerKm");
        if (odo.compareTo(vehicle.getOdometerKm()) < 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Odometer cannot be lower than current vehicle mileage (" + vehicle.getOdometerKm() + " km)");
        }

        TmsFuelRecord record = new TmsFuelRecord();
        record.setOrganisationId(organisationId);
        record.setVehicleId(vehicleId);
        record.setDriverId(driverId);
        record.setFueledAt(fueledAt == null ? Instant.now() : fueledAt);
        record.setQuantityL(qty);
        record.setUnitPrice(price);
        record.setTotalCost(qty.multiply(price).setScale(2, RoundingMode.HALF_UP));
        record.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        record.setOdometerKm(odo);
        record.setFuelType(fuelType == null ? vehicle.getFuelType() : fuelType);
        record.setStationName(blankTo(stationName, ""));
        record.setFullTank(fullTank == null || fullTank);
        record.setNotes(blankTo(notes, ""));
        applyConsumption(record, vehicle);

        TmsFuelRecord saved = fuelRecordRepository.save(record);
        if (odo.compareTo(vehicle.getOdometerKm()) > 0) {
            vehicle.setOdometerKm(odo);
            vehicleRepository.save(vehicle);
        }
        return saved;
    }

    @Transactional
    public TmsFuelRecord update(
            UUID id,
            UUID driverId,
            Instant fueledAt,
            BigDecimal quantityL,
            BigDecimal unitPrice,
            String currency,
            BigDecimal odometerKm,
            TmsFuelType fuelType,
            String stationName,
            Boolean fullTank,
            String notes
    ) {
        TmsFuelRecord record = get(id);
        TmsVehicle vehicle = fleetService.getVehicle(record.getVehicleId());
        if (driverId != null) {
            TmsDriver driver = fleetService.getDriver(driverId);
            if (!record.getOrganisationId().equals(driver.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
            }
            record.setDriverId(driverId);
        }
        if (fueledAt != null) {
            record.setFueledAt(fueledAt);
        }
        if (quantityL != null) {
            record.setQuantityL(requirePositive(quantityL, "quantityL"));
        }
        if (unitPrice != null) {
            record.setUnitPrice(nonNegative(unitPrice, "unitPrice"));
        }
        record.setTotalCost(record.getQuantityL().multiply(record.getUnitPrice()).setScale(2, RoundingMode.HALF_UP));
        if (currency != null) {
            record.setCurrency(blankTo(currency, "MAD").toUpperCase(Locale.ROOT));
        }
        if (odometerKm != null) {
            BigDecimal odo = nonNegative(odometerKm, "odometerKm");
            record.setOdometerKm(odo);
            if (odo.compareTo(vehicle.getOdometerKm()) > 0) {
                vehicle.setOdometerKm(odo);
                vehicleRepository.save(vehicle);
            }
        }
        if (fuelType != null) {
            record.setFuelType(fuelType);
        }
        if (stationName != null) {
            record.setStationName(blankTo(stationName, ""));
        }
        if (fullTank != null) {
            record.setFullTank(fullTank);
        }
        if (notes != null) {
            record.setNotes(blankTo(notes, ""));
        }
        applyConsumption(record, vehicle);
        return fuelRecordRepository.save(record);
    }

    @Transactional
    public void softDelete(UUID id) {
        TmsFuelRecord record = get(id);
        record.setDeletedAt(Instant.now());
        fuelRecordRepository.save(record);
    }

    @Transactional(readOnly = true)
    public FuelConsumptionReportResponse report(UUID organisationId, Instant from, Instant to) {
        List<TmsFuelRecord> rows = search(organisationId, null, false, from, to);
        Map<UUID, Agg> byVehicle = new HashMap<>();
        BigDecimal totalQty = BigDecimal.ZERO;
        BigDecimal totalCost = BigDecimal.ZERO;
        int abnormal = 0;
        for (TmsFuelRecord r : rows) {
            totalQty = totalQty.add(r.getQuantityL());
            totalCost = totalCost.add(r.getTotalCost());
            if (r.isAbnormal()) {
                abnormal++;
            }
            Agg agg = byVehicle.computeIfAbsent(r.getVehicleId(), id -> new Agg());
            agg.records++;
            agg.quantity = agg.quantity.add(r.getQuantityL());
            agg.cost = agg.cost.add(r.getTotalCost());
            if (r.getDistanceSincePrevKm() != null) {
                agg.distance = agg.distance.add(r.getDistanceSincePrevKm());
            }
            if (r.isAbnormal()) {
                agg.abnormal++;
            }
            if (r.getConsumptionLPer100Km() != null) {
                agg.consumptionSum = agg.consumptionSum.add(r.getConsumptionLPer100Km());
                agg.consumptionSamples++;
            }
        }
        List<FuelVehicleReportRow> vehicles = new ArrayList<>();
        for (Map.Entry<UUID, Agg> e : byVehicle.entrySet()) {
            Agg a = e.getValue();
            BigDecimal avg = a.consumptionSamples == 0
                    ? null
                    : a.consumptionSum.divide(BigDecimal.valueOf(a.consumptionSamples), 3, RoundingMode.HALF_UP);
            vehicles.add(new FuelVehicleReportRow(
                    e.getKey(),
                    a.records,
                    a.quantity,
                    a.cost,
                    a.distance,
                    avg,
                    a.abnormal
            ));
        }
        vehicles.sort((a, b) -> b.totalCost().compareTo(a.totalCost()));
        return new FuelConsumptionReportResponse(
                from,
                to,
                rows.size(),
                totalQty,
                totalCost,
                abnormal,
                vehicles
        );
    }

    private void applyConsumption(TmsFuelRecord record, TmsVehicle vehicle) {
        List<TmsFuelRecord> previous = fuelRecordRepository.findPreviousByOdometer(
                record.getVehicleId(), record.getOdometerKm());
        TmsFuelRecord prev = previous.stream()
                .filter(p -> record.getId() == null || !p.getId().equals(record.getId()))
                .findFirst()
                .orElse(null);

        BigDecimal expected = vehicle.getExpectedConsumptionLPer100Km() == null
                ? new BigDecimal("28")
                : vehicle.getExpectedConsumptionLPer100Km();
        record.setExpectedLPer100Km(expected);

        if (prev == null || !record.isFullTank()) {
            record.setPreviousOdometerKm(prev == null ? null : prev.getOdometerKm());
            record.setDistanceSincePrevKm(null);
            record.setConsumptionLPer100Km(null);
            record.setAbnormal(false);
            return;
        }

        BigDecimal distance = record.getOdometerKm().subtract(prev.getOdometerKm());
        if (distance.compareTo(BigDecimal.ZERO) <= 0) {
            record.setPreviousOdometerKm(prev.getOdometerKm());
            record.setDistanceSincePrevKm(BigDecimal.ZERO);
            record.setConsumptionLPer100Km(null);
            record.setAbnormal(false);
            return;
        }

        BigDecimal consumption = record.getQuantityL()
                .multiply(new BigDecimal("100"))
                .divide(distance, 3, RoundingMode.HALF_UP);
        record.setPreviousOdometerKm(prev.getOdometerKm());
        record.setDistanceSincePrevKm(distance);
        record.setConsumptionLPer100Km(consumption);

        boolean abnormal = expected.compareTo(BigDecimal.ZERO) > 0
                && consumption.compareTo(expected.multiply(ABNORMAL_FACTOR)) > 0;
        record.setAbnormal(abnormal);
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static BigDecimal requirePositive(BigDecimal value, String field) {
        if (value == null || value.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be > 0");
        }
        return value;
    }

    private static BigDecimal nonNegative(BigDecimal value, String field) {
        if (value == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " is required");
        }
        if (value.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
        return value;
    }

    private static String blankTo(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private static final class Agg {
        int records;
        BigDecimal quantity = BigDecimal.ZERO;
        BigDecimal cost = BigDecimal.ZERO;
        BigDecimal distance = BigDecimal.ZERO;
        BigDecimal consumptionSum = BigDecimal.ZERO;
        int consumptionSamples;
        int abnormal;
    }
}
