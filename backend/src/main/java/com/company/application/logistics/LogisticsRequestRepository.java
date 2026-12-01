package com.company.application.logistics;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.company.application.task.WarehouseTaskPriority;

public interface LogisticsRequestRepository extends JpaRepository<LogisticsRequest, UUID> {

    Optional<LogisticsRequest> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select r from LogisticsRequest r
            where r.deletedAt is null
              and (:warehouseId is null or r.warehouseId = :warehouseId)
              and (:status is null or r.status = :status)
              and (:requestType is null or r.requestType = :requestType)
              and (:priority is null or r.priority = :priority)
              and (:teamId is null or r.teamId = :teamId)
              and (
                :q is null
                or lower(r.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(r.title) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(r.reference, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            order by r.createdAt desc
            """)
    List<LogisticsRequest> search(
            @Param("q") String q,
            @Param("warehouseId") UUID warehouseId,
            @Param("status") LogisticsRequestStatus status,
            @Param("requestType") LogisticsRequestType requestType,
            @Param("priority") WarehouseTaskPriority priority,
            @Param("teamId") UUID teamId
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from logistics_requests
            where number ~ '^LOR-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select r from LogisticsRequest r
            where r.deletedAt is null
              and r.dueAt is not null
              and r.dueAt < :now
              and r.status in (
                com.company.application.logistics.LogisticsRequestStatus.APPROVED,
                com.company.application.logistics.LogisticsRequestStatus.IN_PROGRESS,
                com.company.application.logistics.LogisticsRequestStatus.AWAITING_VALIDATION
              )
              and (:warehouseId is null or r.warehouseId = :warehouseId)
            order by r.dueAt asc
            """)
    List<LogisticsRequest> findDelayed(
            @Param("warehouseId") UUID warehouseId,
            @Param("now") Instant now
    );

    long countByWarehouseIdAndStatusAndDeletedAtIsNull(UUID warehouseId, LogisticsRequestStatus status);

    long countByStatusAndDeletedAtIsNull(LogisticsRequestStatus status);

    @Query("""
            select count(r) from LogisticsRequest r
            where r.deletedAt is null
              and (:warehouseId is null or r.warehouseId = :warehouseId)
              and r.dueAt is not null
              and r.dueAt < :now
              and r.status in (
                com.company.application.logistics.LogisticsRequestStatus.APPROVED,
                com.company.application.logistics.LogisticsRequestStatus.IN_PROGRESS,
                com.company.application.logistics.LogisticsRequestStatus.AWAITING_VALIDATION
              )
            """)
    long countDelayed(@Param("warehouseId") UUID warehouseId, @Param("now") Instant now);

    @Query(value = """
            select team_id, count(*)
            from logistics_requests
            where deleted_at is null
              and team_id is not null
              and status in ('APPROVED', 'IN_PROGRESS', 'AWAITING_VALIDATION')
              and (cast(:warehouseId as uuid) is null or warehouse_id = cast(:warehouseId as uuid))
            group by team_id
            order by count(*) desc
            """, nativeQuery = true)
    List<Object[]> countOpenByTeam(@Param("warehouseId") UUID warehouseId);

    @Query(value = """
            select assignee_employee_id, count(*)
            from logistics_requests
            where deleted_at is null
              and assignee_employee_id is not null
              and status in ('APPROVED', 'IN_PROGRESS', 'AWAITING_VALIDATION')
              and (cast(:warehouseId as uuid) is null or warehouse_id = cast(:warehouseId as uuid))
            group by assignee_employee_id
            order by count(*) desc
            """, nativeQuery = true)
    List<Object[]> countOpenByAssignee(@Param("warehouseId") UUID warehouseId);

    @Query("""
            select r from LogisticsRequest r
            where r.deletedAt is null
              and r.status in (
                com.company.application.logistics.LogisticsRequestStatus.APPROVED,
                com.company.application.logistics.LogisticsRequestStatus.IN_PROGRESS,
                com.company.application.logistics.LogisticsRequestStatus.AWAITING_VALIDATION
              )
              and (:warehouseId is null or r.warehouseId = :warehouseId)
            """)
    List<LogisticsRequest> findOpenWorkload(@Param("warehouseId") UUID warehouseId);

    @Query("""
            select r from LogisticsRequest r
            where r.deletedAt is null
              and r.scheduledAt is not null
              and r.scheduledAt >= :from
              and r.scheduledAt < :to
              and (:warehouseId is null or r.warehouseId = :warehouseId)
              and r.status not in (
                com.company.application.logistics.LogisticsRequestStatus.CANCELLED
              )
            order by r.scheduledAt asc, r.priority desc
            """)
    List<LogisticsRequest> findPlan(
            @Param("warehouseId") UUID warehouseId,
            @Param("from") Instant from,
            @Param("to") Instant to
    );

    @Query("""
            select r from LogisticsRequest r
            where r.deletedAt is null
              and r.tasksSpawnedAt is null
              and r.status = com.company.application.logistics.LogisticsRequestStatus.APPROVED
              and (r.scheduledAt is null or r.scheduledAt <= :now)
            order by coalesce(r.scheduledAt, r.approvedAt) asc
            """)
    List<LogisticsRequest> findReadyToSpawn(@Param("now") Instant now);

    @Query("""
            select r from LogisticsRequest r
            where r.deletedAt is null
              and r.dueAt is not null
              and r.dueAt < :now
              and r.delayNotifiedAt is null
              and r.status in (
                com.company.application.logistics.LogisticsRequestStatus.APPROVED,
                com.company.application.logistics.LogisticsRequestStatus.IN_PROGRESS,
                com.company.application.logistics.LogisticsRequestStatus.AWAITING_VALIDATION
              )
            order by r.dueAt asc
            """)
    List<LogisticsRequest> findDelayedUnnotified(@Param("now") Instant now);
}
