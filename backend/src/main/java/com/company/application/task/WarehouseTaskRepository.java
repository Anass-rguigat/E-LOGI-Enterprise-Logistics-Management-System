package com.company.application.task;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseTaskRepository extends JpaRepository<WarehouseTask, UUID> {

    Optional<WarehouseTask> findByIdAndDeletedAtIsNull(UUID id);

    List<WarehouseTask> findByDocumentTypeAndDocumentIdAndDeletedAtIsNullOrderByCreatedAtAsc(
            String documentType, UUID documentId);

    @Query("""
            select t from WarehouseTask t
            where t.deletedAt is null
              and (:warehouseId is null or t.warehouseId = :warehouseId)
              and (:status is null or t.status = :status)
              and (:priority is null or t.priority = :priority)
              and (:taskType is null or t.taskType = :taskType)
              and (:assigneeEmployeeId is null or t.assigneeEmployeeId = :assigneeEmployeeId)
              and (
                :overdueOnly = false
                or (
                  t.dueAt is not null
                  and t.dueAt < :now
                  and t.status <> com.company.application.task.WarehouseTaskStatus.DONE
                  and t.status <> com.company.application.task.WarehouseTaskStatus.CANCELLED
                )
              )
              and (
                :q is null
                or lower(t.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(t.title) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(t.reference, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            order by t.createdAt desc
            """)
    List<WarehouseTask> search(
            @Param("q") String q,
            @Param("warehouseId") UUID warehouseId,
            @Param("status") WarehouseTaskStatus status,
            @Param("priority") WarehouseTaskPriority priority,
            @Param("taskType") WarehouseTaskType taskType,
            @Param("assigneeEmployeeId") UUID assigneeEmployeeId,
            @Param("overdueOnly") boolean overdueOnly,
            @Param("now") Instant now
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from warehouse_tasks
            where number ~ '^TSK-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    long countByWarehouseIdAndStatusAndDeletedAtIsNull(UUID warehouseId, WarehouseTaskStatus status);

    @Query(value = """
            select count(*) from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and due_at is not null
              and due_at < :now
              and status not in ('DONE', 'CANCELLED')
            """, nativeQuery = true)
    long countOverdue(@Param("warehouseId") UUID warehouseId, @Param("now") Instant now);

    @Query(value = """
            select count(*) from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and due_at is not null
              and due_at >= :now
              and due_at < :until
              and status not in ('DONE', 'CANCELLED')
            """, nativeQuery = true)
    long countDueSoon(
            @Param("warehouseId") UUID warehouseId,
            @Param("now") Instant now,
            @Param("until") Instant until
    );

    @Query(value = """
            select assignee_employee_id, count(*)
            from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and assignee_employee_id is not null
              and status in ('ASSIGNED', 'IN_PROGRESS')
            group by assignee_employee_id
            order by count(*) desc
            """, nativeQuery = true)
    List<Object[]> countOpenLoadByAssignee(@Param("warehouseId") UUID warehouseId);

    @Query(value = """
            select count(*) from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and status = 'DONE'
              and completed_at >= :fromTs
              and completed_at < :toTs
            """, nativeQuery = true)
    long countCompletedBetween(
            @Param("warehouseId") UUID warehouseId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs
    );

    @Query(value = """
            select task_type, count(*)
            from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and status = 'DONE'
              and completed_at >= :fromTs
              and completed_at < :toTs
            group by task_type
            order by count(*) desc
            """, nativeQuery = true)
    List<Object[]> countCompletedByType(
            @Param("warehouseId") UUID warehouseId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs
    );

    @Query(value = """
            select avg(extract(epoch from (completed_at - started_at)))
            from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and status = 'DONE'
              and started_at is not null
              and completed_at is not null
              and completed_at >= :fromTs
              and completed_at < :toTs
            """, nativeQuery = true)
    Double avgCompletionSeconds(
            @Param("warehouseId") UUID warehouseId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs
    );

    @Query(value = """
            select count(*) from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and status in ('DONE', 'CANCELLED')
              and coalesce(completed_at, cancelled_at) >= :fromTs
              and coalesce(completed_at, cancelled_at) < :toTs
            """, nativeQuery = true)
    long countTerminalBetween(
            @Param("warehouseId") UUID warehouseId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs
    );

    @Query(value = """
            select count(*) from warehouse_tasks
            where deleted_at is null
              and warehouse_id = :warehouseId
              and status = 'DONE'
              and completed_at >= :fromTs
              and completed_at < :toTs
              and due_at is not null
              and completed_at > due_at
            """, nativeQuery = true)
    long countCompletedLate(
            @Param("warehouseId") UUID warehouseId,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs
    );
}
