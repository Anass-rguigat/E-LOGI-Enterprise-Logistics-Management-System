package com.company.application.logistics;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LogisticsIncidentRepository extends JpaRepository<LogisticsIncident, UUID> {

    Optional<LogisticsIncident> findByIdAndRequestId(UUID id, UUID requestId);

    Optional<LogisticsIncident> findById(UUID id);

    List<LogisticsIncident> findByRequestIdOrderByCreatedAtDesc(UUID requestId);

    long countByStatus(LogisticsIncidentStatus status);

    @Query("""
            select count(i) from LogisticsIncident i
            join LogisticsRequest r on r.id = i.requestId
            where i.status in (
                com.company.application.logistics.LogisticsIncidentStatus.OPEN,
                com.company.application.logistics.LogisticsIncidentStatus.ESCALATED
              )
              and r.deletedAt is null
              and (:warehouseId is null or r.warehouseId = :warehouseId)
            """)
    long countOpenByWarehouse(@Param("warehouseId") UUID warehouseId);

    @Query("""
            select i from LogisticsIncident i
            join LogisticsRequest r on r.id = i.requestId
            where r.deletedAt is null
              and (:warehouseId is null or r.warehouseId = :warehouseId)
              and (:status is null or i.status = :status)
              and (:severity is null or i.severity = :severity)
              and (
                :q is null
                or lower(i.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(i.title) like lower(concat('%', cast(:q as string), '%'))
                or lower(r.number) like lower(concat('%', cast(:q as string), '%'))
              )
            order by
              case i.status
                when com.company.application.logistics.LogisticsIncidentStatus.ESCALATED then 0
                when com.company.application.logistics.LogisticsIncidentStatus.OPEN then 1
                else 2
              end,
              case i.severity
                when com.company.application.logistics.LogisticsIncidentSeverity.CRITICAL then 0
                when com.company.application.logistics.LogisticsIncidentSeverity.HIGH then 1
                when com.company.application.logistics.LogisticsIncidentSeverity.MEDIUM then 2
                else 3
              end,
              i.createdAt desc
            """)
    List<LogisticsIncident> search(
            @Param("q") String q,
            @Param("warehouseId") UUID warehouseId,
            @Param("status") LogisticsIncidentStatus status,
            @Param("severity") LogisticsIncidentSeverity severity
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from logistics_incidents
            where number ~ '^LIN-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();
}
