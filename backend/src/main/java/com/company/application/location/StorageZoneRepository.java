package com.company.application.location;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageZoneRepository extends JpaRepository<StorageZone, UUID> {

    Optional<StorageZone> findByIdAndDeletedAtIsNull(UUID id);

    List<StorageZone> findByWarehouseIdAndDeletedAtIsNullOrderByCodeAsc(UUID warehouseId);

    boolean existsByWarehouseIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID warehouseId, String code);

    boolean existsByWarehouseIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
            UUID warehouseId, String code, UUID id
    );

    long countByWarehouseIdAndDeletedAtIsNull(UUID warehouseId);
}
