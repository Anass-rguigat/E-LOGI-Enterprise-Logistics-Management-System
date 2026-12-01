package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsVehiclePositionRepository extends JpaRepository<TmsVehiclePosition, UUID> {

    List<TmsVehiclePosition> findByVehicleIdAndRecordedAtGreaterThanEqualOrderByRecordedAtAsc(
            UUID vehicleId, Instant from
    );

    List<TmsVehiclePosition> findByTripIdOrderByRecordedAtAsc(UUID tripId);

    Optional<TmsVehiclePosition> findFirstByVehicleIdOrderByRecordedAtDesc(UUID vehicleId);

    @Query("""
            select p from TmsVehiclePosition p
            where p.organisationId = :organisationId
              and p.recordedAt = (
                select max(p2.recordedAt) from TmsVehiclePosition p2
                where p2.vehicleId = p.vehicleId
              )
            order by p.recordedAt desc
            """)
    List<TmsVehiclePosition> findLatestPerVehicle(@Param("organisationId") UUID organisationId);
}
