package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsTransportModeRepository extends JpaRepository<TmsTransportMode, UUID> {

    Optional<TmsTransportMode> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNullAndOrganisationIdIsNull(String code);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    @Query(value = """
            select coalesce(max(cast(substring(code from 5) as integer)), 0)
            from tms_transport_modes
            where organisation_id = :organisationId
              and code ~ '^MOD-[0-9]+$'
              and deleted_at is null
            """, nativeQuery = true)
    long findMaxModSequence(@Param("organisationId") UUID organisationId);

    @Query("""
            select m from TmsTransportMode m
            where m.deletedAt is null
              and (:activeOnly = false or m.active = true)
              and (
                :organisationId is null
                or m.organisationId is null
                or m.organisationId = :organisationId
              )
              and (
                :q is null
                or lower(m.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(m.name) like lower(concat('%', cast(:q as string), '%'))
                or lower(m.description) like lower(concat('%', cast(:q as string), '%'))
              )
            order by m.systemMode desc, m.code asc
            """)
    List<TmsTransportMode> search(
            @Param("organisationId") UUID organisationId,
            @Param("activeOnly") boolean activeOnly,
            @Param("q") String q
    );
}