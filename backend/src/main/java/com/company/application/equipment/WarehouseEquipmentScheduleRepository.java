package com.company.application.equipment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseEquipmentScheduleRepository extends JpaRepository<WarehouseEquipmentSchedule, UUID> {

    Optional<WarehouseEquipmentSchedule> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select s from WarehouseEquipmentSchedule s
            where s.deletedAt is null
              and s.organisationId = :organisationId
              and (:filterEquipment = false or s.equipmentId = :equipmentId)
              and (:activeOnly = false or s.active = true)
            order by s.nextDueAt asc nulls last, s.createdAt desc
            """)
    List<WarehouseEquipmentSchedule> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterEquipment") boolean filterEquipment,
            @Param("equipmentId") UUID equipmentId,
            @Param("activeOnly") boolean activeOnly
    );
}