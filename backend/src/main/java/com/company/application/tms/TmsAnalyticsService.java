package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.warehouse.OrganisationRepository;

@Service
public class TmsAnalyticsService {

    private final OrganisationRepository organisationRepository;
    private final TmsTripRepository tripRepository;
    private final TmsFleetService fleetService;
    private final TmsTripService tripService;
    private final TmsShipmentRepository shipmentRepository;
    private final TmsIncidentRepository incidentRepository;

    public TmsAnalyticsService(
            OrganisationRepository organisationRepository,
            TmsTripRepository tripRepository,
            TmsFleetService fleetService,
            TmsTripService tripService,
            TmsShipmentRepository shipmentRepository,
            TmsIncidentRepository incidentRepository
    ) {
        this.organisationRepository = organisationRepository;
        this.tripRepository = tripRepository;
        this.fleetService = fleetService;
        this.tripService = tripService;
        this.shipmentRepository = shipmentRepository;
        this.incidentRepository = incidentRepository;
    }

    public record Booking(
            UUID tripId,
            String tripNumber,
            String title,
            TmsTripStatus status,
            Instant scheduledDeparture,
            Instant scheduledArrival,
            BigDecimal totalWeightKg,
            BigDecimal totalVolumeM3,
            int totalPallets
    ) {
    }

    public record ResourceLane(
            UUID resourceId,
            String resourceType,
            String code,
            String label,
            String operationalStatus,
            List<Booking> bookings
    ) {
    }

    public record PlanResources(List<ResourceLane> vehicles, List<ResourceLane> drivers) {
    }

    public record CapacityVehicle(
            UUID vehicleId,
            String code,
            String plateNumber,
            String operationalStatus,
            BigDecimal maxWeightKg,
            BigDecimal maxVolumeM3,
            int maxPallets,
            BigDecimal bookedWeightKg,
            BigDecimal bookedVolumeM3,
            int bookedPallets,
            int overlappingTrips,
            int weightUtilizationPct,
            int volumeUtilizationPct,
            int palletUtilizationPct
    ) {
    }

    public record CapacityHorizon(Instant from, Instant to, List<CapacityVehicle> vehicles) {
    }

    public record DayRow(
            String day,
            long tripsCompleted,
            long tripsCancelled,
            long deliveriesOk,
            long deliveriesFailed,
            long incidents
    ) {
    }

    public record PerformanceReport(
            Instant from,
            Instant to,
            long tripsCompleted,
            long tripsCancelled,
            long tripsActive,
            long tripsScheduled,
            Double onTimeArrivalPct,
            Double deliveryOtifPct,
            Double avgDistanceKm,
            Double avgEtaMinutes,
            Double fleetUtilizationPct,
            long openIncidents,
            long escalatedIncidents,
            long criticalIncidents,
            List<DayRow> daily
    ) {
    }

    @Transactional(readOnly = true)
    public PlanResources planResources(UUID organisationId, Instant from, Instant to) {
        requireWindow(organisationId, from, to);
        List<TmsTrip> trips = tripRepository.findPlan(organisationId, from, to);
        List<TmsVehicle> vehicles = fleetService.searchVehicles(organisationId, true, null, null);
        List<TmsDriver> drivers = fleetService.searchDrivers(organisationId, true, null);

        Map<UUID, List<Booking>> byVehicle = new LinkedHashMap<>();
        Map<UUID, List<Booking>> byDriver = new LinkedHashMap<>();
        for (TmsVehicle v : vehicles) {
            byVehicle.put(v.getId(), new ArrayList<>());
        }
        for (TmsDriver d : drivers) {
            byDriver.put(d.getId(), new ArrayList<>());
        }
        for (TmsTrip trip : trips) {
            Booking booking = toBooking(trip);
            if (trip.getVehicleId() != null) {
                byVehicle.computeIfAbsent(trip.getVehicleId(), id -> new ArrayList<>()).add(booking);
            }
            if (trip.getDriverId() != null) {
                byDriver.computeIfAbsent(trip.getDriverId(), id -> new ArrayList<>()).add(booking);
            }
        }

        List<ResourceLane> vehicleLanes = new ArrayList<>();
        for (TmsVehicle v : vehicles) {
            vehicleLanes.add(new ResourceLane(
                    v.getId(),
                    "VEHICLE",
                    v.getCode(),
                    v.getPlateNumber(),
                    v.getOperationalStatus() == null ? "" : v.getOperationalStatus().name(),
                    byVehicle.getOrDefault(v.getId(), List.of())));
        }
        List<ResourceLane> driverLanes = new ArrayList<>();
        for (TmsDriver d : drivers) {
            var drv = fleetService.toDriverResponse(d);
            driverLanes.add(new ResourceLane(
                    d.getId(),
                    "DRIVER",
                    d.getCode(),
                    drv.fullName() == null || drv.fullName().isBlank() ? d.getCode() : drv.fullName(),
                    d.getOperationalStatus() == null ? "" : d.getOperationalStatus().name(),
                    byDriver.getOrDefault(d.getId(), List.of())));
        }
        return new PlanResources(vehicleLanes, driverLanes);
    }

    @Transactional(readOnly = true)
    public CapacityHorizon capacityHorizon(UUID organisationId, Instant from, Instant to) {
        requireWindow(organisationId, from, to);
        List<TmsTrip> trips = tripRepository.findPlan(organisationId, from, to);
        List<TmsVehicle> vehicles = fleetService.searchVehicles(organisationId, true, null, null);
        List<CapacityVehicle> rows = new ArrayList<>();
        for (TmsVehicle vehicle : vehicles) {
            BigDecimal weight = BigDecimal.ZERO;
            BigDecimal volume = BigDecimal.ZERO;
            int pallets = 0;
            int overlapping = 0;
            for (TmsTrip trip : trips) {
                if (vehicle.getId().equals(trip.getVehicleId())) {
                    overlapping++;
                    weight = weight.add(nz(trip.getTotalWeightKg()));
                    volume = volume.add(nz(trip.getTotalVolumeM3()));
                    pallets += tripService.totalPalletsOnTrip(trip.getId());
                }
            }
            rows.add(new CapacityVehicle(
                    vehicle.getId(),
                    vehicle.getCode(),
                    vehicle.getPlateNumber(),
                    vehicle.getOperationalStatus() == null ? "" : vehicle.getOperationalStatus().name(),
                    vehicle.getMaxWeightKg(),
                    vehicle.getMaxVolumeM3(),
                    vehicle.getMaxPallets(),
                    weight.setScale(3, RoundingMode.HALF_UP),
                    volume.setScale(3, RoundingMode.HALF_UP),
                    pallets,
                    overlapping,
                    utilizationPct(weight, vehicle.getMaxWeightKg()),
                    utilizationPct(volume, vehicle.getMaxVolumeM3()),
                    vehicle.getMaxPallets() > 0
                            ? Math.min(100, (int) Math.round(pallets * 100.0 / vehicle.getMaxPallets()))
                            : 0
            ));
        }
        rows.sort(Comparator.comparing(CapacityVehicle::code, String.CASE_INSENSITIVE_ORDER));
        return new CapacityHorizon(from, to, rows);
    }

    @Transactional(readOnly = true)
    public PerformanceReport performance(UUID organisationId, Instant from, Instant to) {
        requireWindow(organisationId, from, to);
        List<TmsTrip> trips = tripRepository.findPlan(organisationId, from, to);
        // Also include completed/cancelled whose completed/cancelled timestamps fall in window via search fallback
        List<TmsTrip> allOrg = tripRepository.search(organisationId, null, null);
        List<TmsTrip> inWindow = new ArrayList<>(trips);
        for (TmsTrip t : allOrg) {
            Instant marker = t.getCompletedAt() != null ? t.getCompletedAt()
                    : t.getCancelledAt() != null ? t.getCancelledAt()
                    : t.getScheduledDeparture();
            if (marker != null && !marker.isBefore(from) && marker.isBefore(to)
                    && inWindow.stream().noneMatch(x -> x.getId().equals(t.getId()))) {
                inWindow.add(t);
            }
        }

        long completed = inWindow.stream().filter(t -> t.getStatus() == TmsTripStatus.COMPLETED).count();
        long cancelled = inWindow.stream().filter(t -> t.getStatus() == TmsTripStatus.CANCELLED).count();
        long active = inWindow.stream().filter(t ->
                t.getStatus() == TmsTripStatus.DISPATCHED || t.getStatus() == TmsTripStatus.IN_TRANSIT
                        || t.getStatus() == TmsTripStatus.LOADING || t.getStatus() == TmsTripStatus.ARRIVED
                        || t.getStatus() == TmsTripStatus.ASSIGNED).count();
        long scheduled = trips.size();

        long onTime = 0;
        long withArrival = 0;
        double distSum = 0;
        int distN = 0;
        double etaSum = 0;
        int etaN = 0;
        long tripMinutes = 0;
        for (TmsTrip t : inWindow) {
            if (t.getActualArrival() != null && t.getScheduledArrival() != null) {
                withArrival++;
                if (!t.getActualArrival().isAfter(t.getScheduledArrival())) {
                    onTime++;
                }
            }
            if (t.getDistanceKm() != null && t.getDistanceKm().compareTo(BigDecimal.ZERO) > 0) {
                distSum += t.getDistanceKm().doubleValue();
                distN++;
            }
            if (t.getEtaMinutes() != null && t.getEtaMinutes() > 0) {
                etaSum += t.getEtaMinutes();
                etaN++;
            }
            Instant start = t.getActualDeparture() != null ? t.getActualDeparture() : t.getScheduledDeparture();
            Instant end = t.getActualArrival() != null ? t.getActualArrival() : t.getScheduledArrival();
            if (start != null && end != null && end.isAfter(start)) {
                tripMinutes += Duration.between(start, end).toMinutes();
            }
        }

        List<TmsShipment> shipments = shipmentRepository.search(organisationId, null, null, null, null);
        long delivered = 0;
        long failed = 0;
        for (TmsShipment s : shipments) {
            Instant marker = s.getDeliveredAt() != null ? s.getDeliveredAt() : s.getFailedAt();
            if (marker == null || marker.isBefore(from) || !marker.isBefore(to)) {
                continue;
            }
            if (s.getStatus() == TmsShipmentStatus.DELIVERED) {
                delivered++;
            } else if (s.getStatus() == TmsShipmentStatus.FAILED) {
                failed++;
            }
        }
        long terminalDeliveries = delivered + failed;

        List<TmsIncident> incidents = incidentRepository.search(
                organisationId, null, null, null, null, null, null);
        long openInc = 0;
        long escInc = 0;
        long critInc = 0;
        Map<String, long[]> dailyMap = new LinkedHashMap<>();
        DateTimeFormatter fmt = DateTimeFormatter.ISO_LOCAL_DATE;
        LocalDate cursor = LocalDate.ofInstant(from, ZoneOffset.UTC);
        LocalDate endDay = LocalDate.ofInstant(to.minusSeconds(1), ZoneOffset.UTC);
        while (!cursor.isAfter(endDay)) {
            dailyMap.put(cursor.format(fmt), new long[5]);
            cursor = cursor.plusDays(1);
        }
        for (TmsTrip t : inWindow) {
            Instant marker = t.getCompletedAt() != null ? t.getCompletedAt()
                    : t.getCancelledAt() != null ? t.getCancelledAt()
                    : t.getScheduledDeparture();
            if (marker == null) {
                continue;
            }
            String day = LocalDate.ofInstant(marker, ZoneOffset.UTC).format(fmt);
            long[] row = dailyMap.computeIfAbsent(day, k -> new long[5]);
            if (t.getStatus() == TmsTripStatus.COMPLETED) {
                row[0]++;
            } else if (t.getStatus() == TmsTripStatus.CANCELLED) {
                row[1]++;
            }
        }
        for (TmsShipment s : shipments) {
            Instant marker = s.getDeliveredAt() != null ? s.getDeliveredAt() : s.getFailedAt();
            if (marker == null || marker.isBefore(from) || !marker.isBefore(to)) {
                continue;
            }
            String day = LocalDate.ofInstant(marker, ZoneOffset.UTC).format(fmt);
            long[] row = dailyMap.computeIfAbsent(day, k -> new long[5]);
            if (s.getStatus() == TmsShipmentStatus.DELIVERED) {
                row[2]++;
            } else if (s.getStatus() == TmsShipmentStatus.FAILED) {
                row[3]++;
            }
        }
        for (TmsIncident i : incidents) {
            if (i.getCreatedAt() == null || i.getCreatedAt().isBefore(from) || !i.getCreatedAt().isBefore(to)) {
                continue;
            }
            if (i.getStatus() == TmsIncidentStatus.OPEN) {
                openInc++;
            } else if (i.getStatus() == TmsIncidentStatus.ESCALATED) {
                escInc++;
            }
            if (i.getSeverity() == TmsIncidentSeverity.CRITICAL && i.getStatus() != TmsIncidentStatus.RESOLVED) {
                critInc++;
            }
            String day = LocalDate.ofInstant(i.getCreatedAt(), ZoneOffset.UTC).format(fmt);
            long[] row = dailyMap.computeIfAbsent(day, k -> new long[5]);
            row[4]++;
        }

        long vehicleCount = Math.max(1, fleetService.searchVehicles(organisationId, true, null, null).size());
        long windowMinutes = Math.max(1, Duration.between(from, to).toMinutes());
        double fleetUtil = Math.min(100.0, (tripMinutes * 100.0) / (vehicleCount * windowMinutes));

        List<DayRow> daily = dailyMap.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> new DayRow(
                        e.getKey(), e.getValue()[0], e.getValue()[1],
                        e.getValue()[2], e.getValue()[3], e.getValue()[4]))
                .toList();

        return new PerformanceReport(
                from,
                to,
                completed,
                cancelled,
                active,
                scheduled,
                withArrival == 0 ? null : round1(onTime * 100.0 / withArrival),
                terminalDeliveries == 0 ? null : round1(delivered * 100.0 / terminalDeliveries),
                distN == 0 ? null : round1(distSum / distN),
                etaN == 0 ? null : round1(etaSum / etaN),
                round1(fleetUtil),
                openInc,
                escInc,
                critInc,
                daily
        );
    }

    public String performanceCsv(UUID organisationId, Instant from, Instant to) {
        PerformanceReport report = performance(organisationId, from, to);
        StringBuilder sb = new StringBuilder();
        sb.append("metric,value\n");
        sb.append("from,").append(report.from()).append('\n');
        sb.append("to,").append(report.to()).append('\n');
        sb.append("tripsCompleted,").append(report.tripsCompleted()).append('\n');
        sb.append("tripsCancelled,").append(report.tripsCancelled()).append('\n');
        sb.append("tripsActive,").append(report.tripsActive()).append('\n');
        sb.append("tripsScheduled,").append(report.tripsScheduled()).append('\n');
        sb.append("onTimeArrivalPct,").append(nullToEmpty(report.onTimeArrivalPct())).append('\n');
        sb.append("deliveryOtifPct,").append(nullToEmpty(report.deliveryOtifPct())).append('\n');
        sb.append("avgDistanceKm,").append(nullToEmpty(report.avgDistanceKm())).append('\n');
        sb.append("avgEtaMinutes,").append(nullToEmpty(report.avgEtaMinutes())).append('\n');
        sb.append("fleetUtilizationPct,").append(nullToEmpty(report.fleetUtilizationPct())).append('\n');
        sb.append("openIncidents,").append(report.openIncidents()).append('\n');
        sb.append("escalatedIncidents,").append(report.escalatedIncidents()).append('\n');
        sb.append("criticalIncidents,").append(report.criticalIncidents()).append('\n');
        sb.append('\n');
        sb.append("day,tripsCompleted,tripsCancelled,deliveriesOk,deliveriesFailed,incidents\n");
        for (DayRow row : report.daily()) {
            sb.append(row.day()).append(',')
                    .append(row.tripsCompleted()).append(',')
                    .append(row.tripsCancelled()).append(',')
                    .append(row.deliveriesOk()).append(',')
                    .append(row.deliveriesFailed()).append(',')
                    .append(row.incidents()).append('\n');
        }
        return sb.toString();
    }

    private Booking toBooking(TmsTrip trip) {
        return new Booking(
                trip.getId(),
                trip.getNumber(),
                trip.getTitle(),
                trip.getStatus(),
                trip.getScheduledDeparture(),
                trip.getScheduledArrival(),
                nz(trip.getTotalWeightKg()),
                nz(trip.getTotalVolumeM3()),
                tripService.totalPalletsOnTrip(trip.getId())
        );
    }

    private void requireWindow(UUID organisationId, Instant from, Instant to) {
        if (organisationId == null || !organisationRepository.existsById(organisationId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
        if (from == null || to == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to are required");
        }
        if (!to.isAfter(from)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "to must be after from");
        }
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    private static int utilizationPct(BigDecimal booked, BigDecimal max) {
        if (max == null || max.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        return Math.min(100, booked.multiply(BigDecimal.valueOf(100))
                .divide(max, 0, RoundingMode.HALF_UP).intValue());
    }

    private static Double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static String nullToEmpty(Double v) {
        return v == null ? "" : String.valueOf(v);
    }
}
