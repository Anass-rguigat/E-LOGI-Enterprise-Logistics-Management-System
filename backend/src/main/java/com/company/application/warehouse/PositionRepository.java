package com.company.application.warehouse;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PositionRepository extends JpaRepository<Position, UUID> {

    Optional<Position> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByDepartmentIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID departmentId, String code);

    boolean existsByDepartmentIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
            UUID departmentId, String code, UUID id);

    @Query("""
            select p from Position p
            where p.deletedAt is null
              and p.departmentId = :departmentId
              and (:status is null or p.status = :status)
              and (
                :q is null or :q = ''
                or lower(p.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(p.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Position> searchByDepartment(
            @Param("departmentId") UUID departmentId,
            @Param("q") String q,
            @Param("status") PositionStatus status,
            Pageable pageable
    );

    @Query("""
            select p from Position p
            where p.deletedAt is null
              and (:departmentId is null or p.departmentId = :departmentId)
              and (:status is null or p.status = :status)
              and (
                :q is null or :q = ''
                or lower(p.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(p.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Position> searchAll(
            @Param("departmentId") UUID departmentId,
            @Param("q") String q,
            @Param("status") PositionStatus status,
            Pageable pageable
    );

    long countByDepartmentIdAndDeletedAtIsNull(UUID departmentId);
}
