package com.company.application.location;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StorageLocationRepository extends JpaRepository<StorageLocation, UUID> {

    Optional<StorageLocation> findByIdAndDeletedAtIsNull(UUID id);

    List<StorageLocation> findByShelfIdAndDeletedAtIsNullOrderByCodeAsc(UUID shelfId);

    List<StorageLocation> findByWarehouseIdAndDeletedAtIsNullOrderByFullCodeAsc(UUID warehouseId);

    boolean existsByShelfIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID shelfId, String code);

    boolean existsByShelfIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(UUID shelfId, String code, UUID id);

    boolean existsByWarehouseIdAndFullCodeIgnoreCaseAndDeletedAtIsNull(UUID warehouseId, String fullCode);

    boolean existsByBarcodeIgnoreCaseAndDeletedAtIsNull(String barcode);

    long countByShelfIdAndDeletedAtIsNull(UUID shelfId);

    long countByWarehouseIdAndDeletedAtIsNull(UUID warehouseId);

    @Query(value = """
            select coalesce(max(cast(substring(barcode from 5) as integer)), 0)
            from warehouse_locations
            where barcode ~ '^LOC-[0-9]+$'
            """, nativeQuery = true)
    long findMaxBarcodeSequence();

    @Query(value = """
            select
                count(*)::bigint,
                count(max_volume_m3)::bigint,
                count(max_weight_kg)::bigint,
                count(max_qty)::bigint,
                coalesce(sum(max_volume_m3), 0),
                coalesce(sum(max_weight_kg), 0),
                coalesce(sum(max_qty), 0)::bigint,
                coalesce(sum(current_volume_m3), 0),
                coalesce(sum(current_weight_kg), 0),
                coalesce(sum(current_qty), 0)::bigint
            from warehouse_locations
            where warehouse_id = :warehouseId
              and deleted_at is null
              and status <> 'INACTIVE'
            """, nativeQuery = true)
    List<Object[]> aggregateCapacity(@Param("warehouseId") UUID warehouseId);
}
