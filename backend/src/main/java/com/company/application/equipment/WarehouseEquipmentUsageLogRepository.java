package com.company.application.equipment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface WarehouseEquipmentUsageLogRepository extends JpaRepository<WarehouseEquipmentUsageLog, UUID> {

    List<WarehouseEquipmentUsageLog> findByEquipmentIdOrderByStartedAtDesc(UUID equipmentId);

    Optional<WarehouseEquipmentUsageLog> findFirstByEquipmentIdAndEndedAtIsNullOrderByStartedAtDesc(UUID equipmentId);
}