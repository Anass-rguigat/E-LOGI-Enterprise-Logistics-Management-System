package com.company.application.equipment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface WarehouseEquipmentAssignmentRepository extends JpaRepository<WarehouseEquipmentAssignment, UUID> {

    List<WarehouseEquipmentAssignment> findByEquipmentIdOrderByAssignedAtDesc(UUID equipmentId);

    Optional<WarehouseEquipmentAssignment> findFirstByEquipmentIdAndReleasedAtIsNullOrderByAssignedAtDesc(
            UUID equipmentId
    );
}