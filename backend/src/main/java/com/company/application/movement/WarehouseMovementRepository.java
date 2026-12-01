package com.company.application.movement;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseMovementRepository extends JpaRepository<WarehouseMovement, UUID> {

    Optional<WarehouseMovement> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select m from WarehouseMovement m
            where m.deletedAt is null
              and (:fromWarehouseId is null or m.fromWarehouseId = :fromWarehouseId)
              and (:status is null or m.status = :status)
              and (:movementType is null or m.movementType = :movementType)
              and (
                :q is null
                or lower(m.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(m.reference, '')) like lower(concat('%', cast(:q as string), '%'))
                or lower(m.reason) like lower(concat('%', cast(:q as string), '%'))
              )
            order by m.createdAt desc
            """)
    List<WarehouseMovement> search(
            @Param("q") String q,
            @Param("fromWarehouseId") UUID fromWarehouseId,
            @Param("status") WarehouseMovementStatus status,
            @Param("movementType") WarehouseMovementType movementType
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from warehouse_movements
            where number ~ '^MOV-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();
}
