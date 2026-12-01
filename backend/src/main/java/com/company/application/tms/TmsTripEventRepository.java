package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsTripEventRepository extends JpaRepository<TmsTripEvent, UUID> {

    List<TmsTripEvent> findByTripIdOrderByCreatedAtAsc(UUID tripId);

    @Query("""
            select new com.company.application.tms.TmsHistoryRow(
                e.id,
                t.id,
                t.number,
                t.title,
                t.status,
                t.organisationId,
                e.eventType,
                e.message,
                e.actorUserId,
                e.createdAt
            )
            from TmsTripEvent e
            join TmsTrip t on t.id = e.tripId
            where t.deletedAt is null
              and (:organisationId is null or t.organisationId = :organisationId)
              and e.createdAt >= :fromTs
              and e.createdAt < :toTs
              and (:eventType = '' or e.eventType = :eventType)
              and (
                :q = ''
                or lower(t.number) like lower(concat('%', :q, '%'))
                or lower(t.title) like lower(concat('%', :q, '%'))
                or lower(e.message) like lower(concat('%', :q, '%'))
                or lower(e.eventType) like lower(concat('%', :q, '%'))
              )
            order by e.createdAt desc
            """)
    List<TmsHistoryRow> searchHistory(
            @Param("organisationId") UUID organisationId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs,
            @Param("eventType") String eventType,
            @Param("q") String q,
            Pageable pageable
    );
}
