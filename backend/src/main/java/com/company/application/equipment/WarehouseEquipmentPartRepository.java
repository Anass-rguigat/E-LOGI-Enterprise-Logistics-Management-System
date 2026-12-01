package com.company.application.equipment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface WarehouseEquipmentPartRepository extends JpaRepository<WarehouseEquipmentPart, UUID> {

    Optional<WarehouseEquipmentPart> findByIdAndDeletedAtIsNull(UUID id);

    List<WarehouseEquipmentPart> findByOrderIdAndDeletedAtIsNullOrderByCreatedAtAsc(UUID orderId);
}