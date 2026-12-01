package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsLoadingPlanRepository extends JpaRepository<TmsLoadingPlan, UUID> {

    Optional<TmsLoadingPlan> findByIdAndDeletedAtIsNull(UUID id);

    Optional<TmsLoadingPlan> findByTripIdAndDeletedAtIsNullAndStatusNot(UUID tripId, TmsLoadingPlanStatus status);

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_loading_plans
            where number ~ '^LDG-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select p from TmsLoadingPlan p
            where p.deletedAt is null
              and p.organisationId = :organisationId
              and (:filterTrip = false or p.tripId = :tripId)
              and (:filterVehicle = false or p.vehicleId = :vehicleId)
              and (:status is null or p.status = :status)
              and (
                :q is null
                or lower(p.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(p.zoneCode) like lower(concat('%', cast(:q as string), '%'))
                or lower(p.zoneName) like lower(concat('%', cast(:q as string), '%'))
              )
            order by p.createdAt desc
            """)
    List<TmsLoadingPlan> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterTrip") boolean filterTrip,
            @Param("tripId") UUID tripId,
            @Param("filterVehicle") boolean filterVehicle,
            @Param("vehicleId") UUID vehicleId,
            @Param("status") TmsLoadingPlanStatus status,
            @Param("q") String q
    );
}
