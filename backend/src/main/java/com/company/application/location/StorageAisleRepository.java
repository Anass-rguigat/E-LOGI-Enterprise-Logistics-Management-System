package com.company.application.location;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageAisleRepository extends JpaRepository<StorageAisle, UUID> {

    Optional<StorageAisle> findByIdAndDeletedAtIsNull(UUID id);

    List<StorageAisle> findByAreaIdAndDeletedAtIsNullOrderByCodeAsc(UUID areaId);

    boolean existsByAreaIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID areaId, String code);

    boolean existsByAreaIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(UUID areaId, String code, UUID id);

    long countByAreaIdAndDeletedAtIsNull(UUID areaId);

    long countByWarehouseIdAndDeletedAtIsNull(UUID warehouseId);
}
