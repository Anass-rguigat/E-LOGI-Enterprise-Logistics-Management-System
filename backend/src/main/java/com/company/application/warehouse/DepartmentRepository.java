package com.company.application.warehouse;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DepartmentRepository extends JpaRepository<Department, UUID> {

    Optional<Department> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByWarehouseIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID warehouseId, String code);

    boolean existsByWarehouseIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
            UUID warehouseId, String code, UUID id);

    @Query("""
            select d from Department d
            where d.deletedAt is null
              and d.warehouseId = :warehouseId
              and (:status is null or d.status = :status)
              and (
                :q is null or :q = ''
                or lower(d.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(d.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Department> searchByWarehouse(
            @Param("warehouseId") UUID warehouseId,
            @Param("q") String q,
            @Param("status") DepartmentStatus status,
            Pageable pageable
    );

    @Query("""
            select d from Department d
            where d.deletedAt is null
              and (:warehouseId is null or d.warehouseId = :warehouseId)
              and (:status is null or d.status = :status)
              and (
                :q is null or :q = ''
                or lower(d.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(d.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Department> searchAll(
            @Param("warehouseId") UUID warehouseId,
            @Param("q") String q,
            @Param("status") DepartmentStatus status,
            Pageable pageable
    );

    long countByWarehouseIdAndDeletedAtIsNull(UUID warehouseId);
}
