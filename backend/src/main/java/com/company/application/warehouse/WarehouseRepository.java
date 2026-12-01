package com.company.application.warehouse;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseRepository extends JpaRepository<Warehouse, UUID> {

    Optional<Warehouse> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
            UUID organisationId, String code, UUID id);

    @Query("""
            select w from Warehouse w
            where w.deletedAt is null
              and (:status is null or w.status = :status)
              and (
                :q is null or :q = ''
                or lower(w.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(w.name) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(w.city, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Warehouse> search(
            @Param("q") String q,
            @Param("status") WarehouseStatus status,
            Pageable pageable
    );

    long countByOrganisationIdAndDeletedAtIsNull(UUID organisationId);
}
