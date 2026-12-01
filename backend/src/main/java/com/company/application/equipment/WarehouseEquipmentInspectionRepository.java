package com.company.application.equipment;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface WarehouseEquipmentInspectionRepository extends JpaRepository<WarehouseEquipmentInspection, UUID> {

    List<WarehouseEquipmentInspection> findByEquipmentIdAndDeletedAtIsNullOrderByInspectedAtDesc(UUID equipmentId);
}