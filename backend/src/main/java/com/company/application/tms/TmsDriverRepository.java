package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsDriverRepository extends JpaRepository<TmsDriver, UUID> {

    Optional<TmsDriver> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
            UUID organisationId, String code, UUID id);

    boolean existsByEmployeeIdAndDeletedAtIsNull(UUID employeeId);

    boolean existsByEmployeeIdAndDeletedAtIsNullAndIdNot(UUID employeeId, UUID id);

    Optional<TmsDriver> findByEmployeeIdAndDeletedAtIsNull(UUID employeeId);

    @Query(value = """
            select coalesce(max(cast(substring(code from 5) as integer)), 0)
            from tms_drivers
            where organisation_id = :organisationId
              and code ~ '^DRV-[0-9]+$'
              and deleted_at is null
            """, nativeQuery = true)
    long findMaxDrvSequence(@Param("organisationId") UUID organisationId);

    @Query("""
            select d from TmsDriver d
            where d.deletedAt is null
              and d.organisationId = :organisationId
              and (:activeOnly = false or d.active = true)
              and (
                :q is null
                or lower(d.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(d.licenseNo) like lower(concat('%', cast(:q as string), '%'))
              )
            order by d.code asc
            """)
    List<TmsDriver> search(
            @Param("organisationId") UUID organisationId,
            @Param("activeOnly") boolean activeOnly,
            @Param("q") String q
    );

    @Query("""
            select d from TmsDriver d
            where d.deletedAt is null
              and d.organisationId = :organisationId
              and (:activeOnly = false or d.active = true)
            order by d.code asc
            """)
    List<TmsDriver> listAll(
            @Param("organisationId") UUID organisationId,
            @Param("activeOnly") boolean activeOnly
    );
}