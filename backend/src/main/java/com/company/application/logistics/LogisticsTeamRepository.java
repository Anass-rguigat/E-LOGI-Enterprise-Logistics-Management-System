package com.company.application.logistics;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LogisticsTeamRepository extends JpaRepository<LogisticsTeam, UUID> {

    Optional<LogisticsTeam> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select t from LogisticsTeam t
            where t.deletedAt is null
              and (:organisationId is null or t.organisationId = :organisationId)
              and (:warehouseId is null or t.warehouseId = :warehouseId)
              and (:activeOnly = false or t.active = true)
              and (
                :q is null
                or lower(t.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(t.name) like lower(concat('%', cast(:q as string), '%'))
              )
            order by t.name asc
            """)
    List<LogisticsTeam> search(
            @Param("organisationId") UUID organisationId,
            @Param("warehouseId") UUID warehouseId,
            @Param("activeOnly") boolean activeOnly,
            @Param("q") String q
    );

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
            UUID organisationId, String code, UUID id);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    @Query(value = """
            select coalesce(max(cast(substring(code from 5) as integer)), 0)
            from logistics_teams
            where code ~ '^LTM-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();
}
