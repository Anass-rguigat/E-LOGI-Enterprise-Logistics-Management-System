package com.company.application.attendance;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkShiftRepository extends JpaRepository<WorkShift, UUID> {

    Optional<WorkShift> findByIdAndDeletedAtIsNull(UUID id);

    Optional<WorkShift> findByWarehouseIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID warehouseId, String code);

    boolean existsByWarehouseIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID warehouseId, String code);

    boolean existsByWarehouseIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
            UUID warehouseId, String code, UUID id);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    @Query(value = """
            select coalesce(max(cast(substring(code from 4) as integer)), 0)
            from work_shifts
            where code ~ '^WS-[0-9]+$'
            """, nativeQuery = true)
    long findMaxShiftSequence();

    List<WorkShift> findByActiveTrueAndDeletedAtIsNullOrderByNameAsc();

    @Query("""
            select s from WorkShift s
            where s.deletedAt is null
              and s.active = true
              and s.warehouseId = :warehouseId
              and (s.departmentId is null or s.departmentId = :departmentId)
              and (s.positionId is null or s.positionId = :positionId)
            order by
              case when s.positionId is not null then 0 else 1 end,
              case when s.departmentId is not null then 0 else 1 end,
              s.name asc
            """)
    List<WorkShift> findApplicable(
            @Param("warehouseId") UUID warehouseId,
            @Param("departmentId") UUID departmentId,
            @Param("positionId") UUID positionId
    );

    @Query("""
            select s from WorkShift s
            where s.deletedAt is null
              and (:active is null or s.active = :active)
              and (:warehouseId is null or s.warehouseId = :warehouseId)
              and (:departmentId is null or s.departmentId = :departmentId)
              and (:positionId is null or s.positionId = :positionId)
              and (
                :q is null or :q = ''
                or lower(s.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(s.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<WorkShift> search(
            @Param("q") String q,
            @Param("active") Boolean active,
            @Param("warehouseId") UUID warehouseId,
            @Param("departmentId") UUID departmentId,
            @Param("positionId") UUID positionId,
            Pageable pageable
    );
}
