package com.company.application.logistics;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LogisticsRequestEventRepository extends JpaRepository<LogisticsRequestEvent, UUID> {

    List<LogisticsRequestEvent> findByRequestIdOrderByCreatedAtAsc(UUID requestId);

    @Query("""
            select new com.company.application.logistics.LogisticsHistoryRow(
                e.id,
                r.id,
                r.number,
                r.title,
                r.status,
                r.warehouseId,
                e.eventType,
                e.message,
                e.actorUserId,
                e.createdAt
            )
            from LogisticsRequestEvent e
            join LogisticsRequest r on r.id = e.requestId
            where r.deletedAt is null
              and (:warehouseId is null or r.warehouseId = :warehouseId)
              and e.createdAt >= :fromTs
              and e.createdAt < :toTs
              and (:eventType = '' or e.eventType = :eventType)
              and (
                :q = ''
                or lower(r.number) like lower(concat('%', :q, '%'))
                or lower(r.title) like lower(concat('%', :q, '%'))
                or lower(e.message) like lower(concat('%', :q, '%'))
                or lower(e.eventType) like lower(concat('%', :q, '%'))
              )
            order by e.createdAt desc
            """)
    List<LogisticsHistoryRow> searchHistory(
            @Param("warehouseId") UUID warehouseId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs,
            @Param("eventType") String eventType,
            @Param("q") String q,
            Pageable pageable
    );
}
