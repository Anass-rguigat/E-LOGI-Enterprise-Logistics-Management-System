package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsFuelRecordRepository extends JpaRepository<TmsFuelRecord, UUID> {

    Optional<TmsFuelRecord> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select f from TmsFuelRecord f
            where f.deletedAt is null
              and f.organisationId = :organisationId
              and (:filterVehicle = false or f.vehicleId = :vehicleId)
              and (:abnormalOnly = false or f.abnormal = true)
              and f.fueledAt >= :from
              and f.fueledAt < :to
            order by f.fueledAt desc
            """)
    List<TmsFuelRecord> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterVehicle") boolean filterVehicle,
            @Param("vehicleId") UUID vehicleId,
            @Param("abnormalOnly") boolean abnormalOnly,
            @Param("from") Instant from,
            @Param("to") Instant to
    );

    @Query("""
            select f from TmsFuelRecord f
            where f.deletedAt is null
              and f.vehicleId = :vehicleId
              and f.odometerKm < :odometerKm
            order by f.odometerKm desc
            """)
    List<TmsFuelRecord> findPreviousByOdometer(
            @Param("vehicleId") UUID vehicleId,
            @Param("odometerKm") java.math.BigDecimal odometerKm
    );
}
