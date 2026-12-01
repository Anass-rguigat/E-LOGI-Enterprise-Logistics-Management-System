package com.company.application.logisticsdoc;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LogisticsDocumentRepository extends JpaRepository<LogisticsDocument, UUID> {

    Optional<LogisticsDocument> findByIdAndDeletedAtIsNull(UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(number from 6) as integer)), 0)
            from logistics_documents
            where number ~ '^LDOC-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    Optional<LogisticsDocument> findTopByOrganisationIdAndDocumentKindAndSourceEntityTypeAndSourceEntityIdAndDeletedAtIsNullOrderByVersionNoDesc(
            UUID organisationId,
            LogisticsDocumentKind documentKind,
            LogisticsSourceEntityType sourceEntityType,
            UUID sourceEntityId
    );

    @Query("""
            select d from LogisticsDocument d
            where d.deletedAt is null
              and d.organisationId = :organisationId
              and (:kind is null or d.documentKind = :kind)
              and (:status is null or d.status = :status)
              and (:sourceEntityType is null or d.sourceEntityType = :sourceEntityType)
              and (:sourceEntityId is null or d.sourceEntityId = :sourceEntityId)
              and (
                :q is null or :q = ''
                or lower(d.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(d.title) like lower(concat('%', cast(:q as string), '%'))
                or lower(d.sourceNumber) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<LogisticsDocument> search(
            @Param("organisationId") UUID organisationId,
            @Param("kind") LogisticsDocumentKind kind,
            @Param("status") LogisticsDocumentStatus status,
            @Param("sourceEntityType") LogisticsSourceEntityType sourceEntityType,
            @Param("sourceEntityId") UUID sourceEntityId,
            @Param("q") String q,
            Pageable pageable
    );

    List<LogisticsDocument> findByOrganisationIdAndDocumentKindAndSourceEntityTypeAndSourceEntityIdAndDeletedAtIsNullOrderByVersionNoDesc(
            UUID organisationId,
            LogisticsDocumentKind documentKind,
            LogisticsSourceEntityType sourceEntityType,
            UUID sourceEntityId
    );
}