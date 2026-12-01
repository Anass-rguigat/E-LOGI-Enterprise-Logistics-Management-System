package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsShipmentRepository extends JpaRepository<TmsShipment, UUID> {

    Optional<TmsShipment> findByIdAndDeletedAtIsNull(UUID id);

    List<TmsShipment> findByGroupIdAndDeletedAtIsNull(UUID groupId);

    List<TmsShipment> findByRequestIdAndDeletedAtIsNull(UUID requestId);

    long countByOrganisationIdAndStatusAndDeletedAtIsNull(UUID organisationId, TmsShipmentStatus status);

  @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_shipments
            where number ~ '^SHP-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select s from TmsShipment s
            where s.deletedAt is null
              and s.organisationId = :organisationId
              and (:status is null or s.status = :status)
              and (:requestId is null or s.requestId = :requestId)
              and (:groupId is null or s.groupId = :groupId)
              and (
                :q is null
                or lower(s.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(s.title) like lower(concat('%', cast(:q as string), '%'))
                or lower(s.customerReference) like lower(concat('%', cast(:q as string), '%'))
              )
            order by s.createdAt desc
            """)
    List<TmsShipment> search(
            @Param("organisationId") UUID organisationId,
            @Param("q") String q,
            @Param("status") TmsShipmentStatus status,
            @Param("requestId") UUID requestId,
            @Param("groupId") UUID groupId
    );
}
