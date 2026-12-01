package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsLocationRepository extends JpaRepository<TmsLocation, UUID> {

    Optional<TmsLocation> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
            UUID organisationId, String code, UUID id);

    boolean existsByOrganisationIdAndWarehouseIdAndDeletedAtIsNull(UUID organisationId, UUID warehouseId);

    @Query(value = """
            select coalesce(max(cast(substring(code from 5) as integer)), 0)
            from tms_locations
            where organisation_id = :organisationId
              and code ~ '^LOC-[0-9]+$'
              and deleted_at is null
            """, nativeQuery = true)
    long findMaxLocSequence(@Param("organisationId") UUID organisationId);

    @Query("""
            select l from TmsLocation l
            where l.deletedAt is null
              and l.organisationId = :organisationId
              and (:activeOnly = false or l.active = true)
              and (:locationType is null or l.locationType = :locationType)
              and (
                :q is null
                or lower(l.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(l.name) like lower(concat('%', cast(:q as string), '%'))
                or lower(l.city) like lower(concat('%', cast(:q as string), '%'))
                or lower(l.address) like lower(concat('%', cast(:q as string), '%'))
              )
            order by l.code asc
            """)
    List<TmsLocation> search(
            @Param("organisationId") UUID organisationId,
            @Param("activeOnly") boolean activeOnly,
            @Param("locationType") TmsLocationType locationType,
            @Param("q") String q
    );
}
