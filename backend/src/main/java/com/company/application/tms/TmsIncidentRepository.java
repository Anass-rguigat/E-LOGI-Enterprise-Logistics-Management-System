package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsIncidentRepository extends JpaRepository<TmsIncident, UUID> {

    Optional<TmsIncident> findById(UUID id);

    List<TmsIncident> findByTripIdOrderByCreatedAtDesc(UUID tripId);

    List<TmsIncident> findByShipmentIdOrderByCreatedAtDesc(UUID shipmentId);

    long countByOrganisationIdAndStatus(UUID organisationId, TmsIncidentStatus status);

  @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_incidents
            where number ~ '^TIN-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select i from TmsIncident i
            where i.organisationId = :organisationId
              and (:status is null or i.status = :status)
              and (:severity is null or i.severity = :severity)
              and (:category is null or i.category = :category)
              and (:tripId is null or i.tripId = :tripId)
              and (:shipmentId is null or i.shipmentId = :shipmentId)
              and (
                :q is null
                or lower(i.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(i.title) like lower(concat('%', cast(:q as string), '%'))
              )
            order by
              case i.status
                when com.company.application.tms.TmsIncidentStatus.ESCALATED then 0
                when com.company.application.tms.TmsIncidentStatus.OPEN then 1
                else 2
              end,
              case i.severity
                when com.company.application.tms.TmsIncidentSeverity.CRITICAL then 0
                when com.company.application.tms.TmsIncidentSeverity.HIGH then 1
                when com.company.application.tms.TmsIncidentSeverity.MEDIUM then 2
                else 3
              end,
              i.createdAt desc
            """)
    List<TmsIncident> search(
            @Param("organisationId") UUID organisationId,
            @Param("q") String q,
            @Param("status") TmsIncidentStatus status,
            @Param("severity") TmsIncidentSeverity severity,
            @Param("category") TmsIncidentCategory category,
            @Param("tripId") UUID tripId,
            @Param("shipmentId") UUID shipmentId
    );
}
