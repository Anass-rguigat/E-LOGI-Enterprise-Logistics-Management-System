package com.company.application.equipment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseEquipmentOrderRepository extends JpaRepository<WarehouseEquipmentOrder, UUID> {

    Optional<WarehouseEquipmentOrder> findByIdAndDeletedAtIsNull(UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from warehouse_equipment_orders
            where number ~ '^EQO-[0-9]+$'
            """, nativeQuery = true)
    long findMaxOrderSequence();

    @Query("""
            select o from WarehouseEquipmentOrder o
            where o.deletedAt is null
              and o.organisationId = :organisationId
              and (:filterEquipment = false or o.equipmentId = :equipmentId)
              and (:status is null or o.status = :status)
            order by o.requestedAt desc
            """)
    List<WarehouseEquipmentOrder> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterEquipment") boolean filterEquipment,
            @Param("equipmentId") UUID equipmentId,
            @Param("status") EquipmentOrderStatus status
    );

    long countByEquipmentIdAndStatusInAndDeletedAtIsNull(
            UUID equipmentId,
            List<EquipmentOrderStatus> statuses
    );
}