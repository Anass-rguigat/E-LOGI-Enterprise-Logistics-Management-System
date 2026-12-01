package com.company.application.logisticsdoc;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LogisticsDocumentTemplateRepository extends JpaRepository<LogisticsDocumentTemplate, UUID> {

    List<LogisticsDocumentTemplate> findByOrganisationIdAndDeletedAtIsNullOrderByDocumentKindAscNameAsc(
            UUID organisationId
    );

    Optional<LogisticsDocumentTemplate> findByIdAndDeletedAtIsNull(UUID id);

    Optional<LogisticsDocumentTemplate> findByOrganisationIdAndCodeAndDeletedAtIsNull(
            UUID organisationId,
            String code
    );
}