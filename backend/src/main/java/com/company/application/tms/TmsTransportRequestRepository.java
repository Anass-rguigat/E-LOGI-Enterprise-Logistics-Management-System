package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsTransportRequestRepository extends JpaRepository<TmsTransportRequest, UUID> {

    Optional<TmsTransportRequest> findByIdAndDeletedAtIsNull(UUID id);

    long countByOrganisationIdAndStatusAndDeletedAtIsNull(UUID organisationId, TmsRequestStatus status);

  @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_transport_requests
            where number ~ '^TTR-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select r from TmsTransportRequest r
            where r.deletedAt is null
              and r.organisationId = :organisationId
              and (:status is null or r.status = :status)
              and (:priority is null or r.priority = :priority)
              and (
                :q is null
                or lower(r.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(r.title) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(r.reference, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            order by r.createdAt desc
            """)
    List<TmsTransportRequest> search(
            @Param("organisationId") UUID organisationId,
            @Param("q") String q,
            @Param("status") TmsRequestStatus status,
            @Param("priority") TmsPriority priority
    );

    @Query("""
            select r from TmsTransportRequest r
            where r.deletedAt is null
              and r.organisationId = :organisationId
              and r.scheduledAt is not null
              and r.scheduledAt >= :from
              and r.scheduledAt < :to
              and r.status not in (
                com.company.application.tms.TmsRequestStatus.CANCELLED
              )
            order by r.scheduledAt asc
            """)
    List<TmsTransportRequest> findPlan(
            @Param("organisationId") UUID organisationId,
            @Param("from") Instant from,
            @Param("to") Instant to
    );
}
