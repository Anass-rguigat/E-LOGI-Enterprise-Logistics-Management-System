package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsShipmentGroupRepository extends JpaRepository<TmsShipmentGroup, UUID> {

    Optional<TmsShipmentGroup> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

  @Query(value = """
            select coalesce(max(cast(substring(code from 5) as integer)), 0)
            from tms_shipment_groups
            where code ~ '^GRP-[0-9]+$'
            """, nativeQuery = true)
    long findMaxCodeSequence();

    @Query("""
            select g from TmsShipmentGroup g
            where g.deletedAt is null
              and g.organisationId = :organisationId
              and (
                :q is null
                or lower(g.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(g.name) like lower(concat('%', cast(:q as string), '%'))
              )
            order by g.createdAt desc
            """)
    List<TmsShipmentGroup> search(@Param("organisationId") UUID organisationId, @Param("q") String q);
}
