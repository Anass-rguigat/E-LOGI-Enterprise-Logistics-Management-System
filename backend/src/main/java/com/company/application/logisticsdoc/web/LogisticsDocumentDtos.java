package com.company.application.logisticsdoc.web;

import java.time.Instant;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import com.company.application.logisticsdoc.LogisticsDocument;
import com.company.application.logisticsdoc.LogisticsDocumentAttachment;
import com.company.application.logisticsdoc.LogisticsDocumentKind;
import com.company.application.logisticsdoc.LogisticsDocumentStatus;
import com.company.application.logisticsdoc.LogisticsDocumentTemplate;
import com.company.application.logisticsdoc.LogisticsSourceEntityType;
import com.company.application.files.FileStorageService;

public final class LogisticsDocumentDtos {

    private LogisticsDocumentDtos() {
    }

    public record LogisticsDocumentResponse(
            UUID id,
            UUID organisationId,
            String number,
            String documentKind,
            String documentKindTitle,
            String sourceEntityType,
            UUID sourceEntityId,
            String sourceNumber,
            String title,
            String status,
            int versionNo,
            UUID fileId,
            String fileUrl,
            UUID warehouseId,
            Instant issuedAt,
            UUID issuedByUserId,
            Instant archivedAt,
            Instant validatedAt,
            UUID validatedByUserId,
            Instant signedAt,
            String signedByName,
            String signatureNote,
            String metadataJson,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static LogisticsDocumentResponse from(LogisticsDocument document) {
            LogisticsDocumentKind kind = document.getDocumentKind();
            return new LogisticsDocumentResponse(
                    document.getId(),
                    document.getOrganisationId(),
                    document.getNumber(),
                    kind != null ? kind.name() : null,
                    kind != null ? kind.getTitleFr() : null,
                    document.getSourceEntityType() != null ? document.getSourceEntityType().name() : null,
                    document.getSourceEntityId(),
                    document.getSourceNumber(),
                    document.getTitle(),
                    document.getStatus() != null ? document.getStatus().name() : null,
                    document.getVersionNo(),
                    document.getFileId(),
                    document.getFileId() != null ? FileStorageService.publicUrl(document.getFileId()) : null,
                    document.getWarehouseId(),
                    document.getIssuedAt(),
                    document.getIssuedByUserId(),
                    document.getArchivedAt(),
                    document.getValidatedAt(),
                    document.getValidatedByUserId(),
                    document.getSignedAt(),
                    document.getSignedByName(),
                    document.getSignatureNote(),
                    document.getMetadataJson(),
                    document.getNotes(),
                    document.getCreatedAt(),
                    document.getUpdatedAt()
            );
        }
    }

    public record AttachmentResponse(
            UUID id,
            UUID documentId,
            UUID fileId,
            String fileUrl,
            String label,
            Instant createdAt
    ) {
        public static AttachmentResponse from(LogisticsDocumentAttachment attachment) {
            return new AttachmentResponse(
                    attachment.getId(),
                    attachment.getDocumentId(),
                    attachment.getFileId(),
                    FileStorageService.publicUrl(attachment.getFileId()),
                    attachment.getLabel(),
                    attachment.getCreatedAt()
            );
        }
    }

    public record TemplateResponse(
            UUID id,
            UUID organisationId,
            String code,
            String documentKind,
            String name,
            String description,
            boolean active,
            String bodyTemplate,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static TemplateResponse from(LogisticsDocumentTemplate template) {
            return new TemplateResponse(
                    template.getId(),
                    template.getOrganisationId(),
                    template.getCode(),
                    template.getDocumentKind() != null ? template.getDocumentKind().name() : null,
                    template.getName(),
                    template.getDescription(),
                    template.isActive(),
                    template.getBodyTemplate(),
                    template.getCreatedAt(),
                    template.getUpdatedAt()
            );
        }
    }

    public record GenerateLogisticsDocumentRequest(
            @NotNull UUID organisationId,
            @NotNull LogisticsDocumentKind documentKind,
            @NotNull LogisticsSourceEntityType sourceEntityType,
            @NotNull UUID sourceEntityId,
            Boolean forceNewVersion
    ) {
    }

    public record SignLogisticsDocumentRequest(
            @NotBlank String signedByName,
            String signatureNote
    ) {
    }

    public record AddAttachmentRequest(
            @NotNull UUID fileId,
            String label
    ) {
    }

    public record UpsertTemplateRequest(
            @NotNull UUID organisationId,
            @NotBlank String code,
            @NotNull LogisticsDocumentKind documentKind,
            @NotBlank String name,
            String description,
            Boolean active,
            String bodyTemplate
    ) {
    }
}