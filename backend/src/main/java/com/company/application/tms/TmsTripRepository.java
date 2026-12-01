package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsTripRepository extends JpaRepository<TmsTrip, UUID> {

    Optional<TmsTrip> findByIdAndDeletedAtIsNull(UUID id);

    long countByOrganisationIdAndStatusAndDeletedAtIsNull(UUID organisationId, TmsTripStatus status);

  @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_trips
            where number ~ '^TRP-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.organisationId = :organisationId
              and (:status is null or t.status = :status)
              and (
                :q is null
                or lower(t.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(t.title) like lower(concat('%', cast(:q as string), '%'))
              )
            order by t.createdAt desc
            """)
    List<TmsTrip> search(
            @Param("organisationId") UUID organisationId,
            @Param("q") String q,
            @Param("status") TmsTripStatus status
    );

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.organisationId = :organisationId
              and t.scheduledDeparture is not null
              and t.scheduledDeparture >= :from
              and t.scheduledDeparture < :to
              and t.status <> com.company.application.tms.TmsTripStatus.CANCELLED
            order by t.scheduledDeparture asc
            """)
    List<TmsTrip> findPlan(
            @Param("organisationId") UUID organisationId,
            @Param("from") Instant from,
            @Param("to") Instant to
    );

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.organisationId = :organisationId
              and t.scheduledDeparture is null
              and t.status in (
                com.company.application.tms.TmsTripStatus.PLANNED,
                com.company.application.tms.TmsTripStatus.ASSIGNED
              )
            order by
              case t.priority
                when com.company.application.tms.TmsPriority.URGENT then 0
                when com.company.application.tms.TmsPriority.HIGH then 1
                when com.company.application.tms.TmsPriority.NORMAL then 2
                else 3
              end,
              t.createdAt desc
            """)
    List<TmsTrip> findUnscheduled(@Param("organisationId") UUID organisationId);

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.vehicleId = :vehicleId
            order by coalesce(t.scheduledDeparture, t.createdAt) desc
            """)
    List<TmsTrip> findByVehicleIdAndDeletedAtIsNullOrderByScheduledDepartureDesc(
            @Param("vehicleId") UUID vehicleId
    );

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.vehicleId = :vehicleId
              and t.status in (
                com.company.application.tms.TmsTripStatus.LOADING,
                com.company.application.tms.TmsTripStatus.DISPATCHED,
                com.company.application.tms.TmsTripStatus.IN_TRANSIT,
                com.company.application.tms.TmsTripStatus.ARRIVED
              )
            order by t.createdAt desc
            """)
    List<TmsTrip> findActiveByVehicleId(@Param("vehicleId") UUID vehicleId);

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.organisationId = :organisationId
              and t.status in (
                com.company.application.tms.TmsTripStatus.LOADING,
                com.company.application.tms.TmsTripStatus.DISPATCHED,
                com.company.application.tms.TmsTripStatus.IN_TRANSIT,
                com.company.application.tms.TmsTripStatus.ARRIVED
              )
            order by t.createdAt desc
            """)
    List<TmsTrip> findActiveByOrganisationId(@Param("organisationId") UUID organisationId);

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.driverId = :driverId
              and t.status in (
                com.company.application.tms.TmsTripStatus.LOADING,
                com.company.application.tms.TmsTripStatus.DISPATCHED,
                com.company.application.tms.TmsTripStatus.IN_TRANSIT,
                com.company.application.tms.TmsTripStatus.ARRIVED
              )
            order by t.createdAt desc
            """)
    List<TmsTrip> findActiveByDriverId(@Param("driverId") UUID driverId);

    @Query("""
            select t from TmsTrip t
            where t.deletedAt is null
              and t.driverId = :driverId
            order by coalesce(t.scheduledDeparture, t.createdAt) desc
            """)
    List<TmsTrip> findByDriverIdAndDeletedAtIsNullOrderByScheduledDepartureDesc(
            @Param("driverId") UUID driverId
    );
}
