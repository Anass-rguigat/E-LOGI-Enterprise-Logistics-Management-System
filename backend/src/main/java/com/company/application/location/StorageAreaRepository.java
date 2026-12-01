package com.company.application.location;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageAreaRepository extends JpaRepository<StorageArea, UUID> {

    Optional<StorageArea> findByIdAndDeletedAtIsNull(UUID id);

    List<StorageArea> findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(UUID zoneId);

    List<StorageArea> findByWarehouseIdAndDeletedAtIsNullOrderByCodeAsc(UUID warehouseId);

    boolean existsByZoneIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID zoneId, String code);

    boolean existsByZoneIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(UUID zoneId, String code, UUID id);

    long countByZoneIdAndDeletedAtIsNull(UUID zoneId);

    long countByWarehouseIdAndDeletedAtIsNull(UUID warehouseId);
}
