package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsMaintenanceScheduleRepository extends JpaRepository<TmsMaintenanceSchedule, UUID> {

    Optional<TmsMaintenanceSchedule> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select s from TmsMaintenanceSchedule s
            where s.deletedAt is null
              and s.organisationId = :organisationId
              and (:filterVehicle = false or s.vehicleId = :vehicleId)
              and (:activeOnly = false or s.active = true)
            order by s.nextDueAt asc nulls last, s.createdAt desc
            """)
    List<TmsMaintenanceSchedule> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterVehicle") boolean filterVehicle,
            @Param("vehicleId") UUID vehicleId,
            @Param("activeOnly") boolean activeOnly
    );
}
