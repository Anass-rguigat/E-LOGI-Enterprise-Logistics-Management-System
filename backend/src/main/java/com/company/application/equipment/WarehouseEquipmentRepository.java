package com.company.application.equipment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseEquipmentRepository extends JpaRepository<WarehouseEquipment, UUID> {

    Optional<WarehouseEquipment> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
            UUID organisationId, String code, UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(code from 4) as integer)), 0)
            from warehouse_equipment
            where organisation_id = :organisationId
              and code ~ '^EQ-[0-9]+$'
              and deleted_at is null
            """, nativeQuery = true)
    long findMaxEqSequence(@Param("organisationId") UUID organisationId);

    @Query("""
            select e from WarehouseEquipment e
            where e.deletedAt is null
              and e.organisationId = :organisationId
              and (:warehouseId is null or e.warehouseId = :warehouseId)
              and (:category is null or e.category = :category)
              and (:status is null or e.status = :status)
              and (:activeOnly = false or e.active = true)
              and (
                :q is null
                or lower(e.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.name) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.serialNumber) like lower(concat('%', cast(:q as string), '%'))
              )
            order by e.code asc
            """)
    List<WarehouseEquipment> search(
            @Param("organisationId") UUID organisationId,
            @Param("warehouseId") UUID warehouseId,
            @Param("category") EquipmentCategory category,
            @Param("status") EquipmentStatus status,
            @Param("activeOnly") boolean activeOnly,
            @Param("q") String q
    );
}