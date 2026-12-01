package com.company.application.logisticsdoc;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LogisticsDocumentAttachmentRepository extends JpaRepository<LogisticsDocumentAttachment, UUID> {

    List<LogisticsDocumentAttachment> findByDocumentIdAndDeletedAtIsNullOrderByCreatedAtAsc(UUID documentId);

    Optional<LogisticsDocumentAttachment> findByIdAndDocumentIdAndDeletedAtIsNull(UUID id, UUID documentId);
}