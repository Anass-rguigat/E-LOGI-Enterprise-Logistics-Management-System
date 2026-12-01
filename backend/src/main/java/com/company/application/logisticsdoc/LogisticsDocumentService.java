package com.company.application.logisticsdoc;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.ObjectMapper;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;
import com.company.application.warehouse.Organisation;
import com.company.application.warehouse.OrganisationRepository;

@Service
public class LogisticsDocumentService {

    private final LogisticsDocumentRepository documentRepository;
    private final LogisticsDocumentTemplateRepository templateRepository;
    private final LogisticsDocumentAttachmentRepository attachmentRepository;
    private final LogisticsDocumentSourceLoader sourceLoader;
    private final LogisticsDocumentPdfGenerator pdfGenerator;
    private final FileStorageService fileStorageService;
    private final OrganisationRepository organisationRepository;
    private final ObjectMapper objectMapper;

    public LogisticsDocumentService(
            LogisticsDocumentRepository documentRepository,
            LogisticsDocumentTemplateRepository templateRepository,
            LogisticsDocumentAttachmentRepository attachmentRepository,
            LogisticsDocumentSourceLoader sourceLoader,
            LogisticsDocumentPdfGenerator pdfGenerator,
            FileStorageService fileStorageService,
            OrganisationRepository organisationRepository,
            ObjectMapper objectMapper
    ) {
        this.documentRepository = documentRepository;
        this.templateRepository = templateRepository;
        this.attachmentRepository = attachmentRepository;
        this.sourceLoader = sourceLoader;
        this.pdfGenerator = pdfGenerator;
        this.fileStorageService = fileStorageService;
        this.organisationRepository = organisationRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public Page<LogisticsDocument> search(
            UUID organisationId,
            LogisticsDocumentKind kind,
            LogisticsDocumentStatus status,
            LogisticsSourceEntityType sourceEntityType,
            UUID sourceEntityId,
            String q,
            Pageable pageable
    ) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
        return documentRepository.search(
                organisationId,
                kind,
                status,
                sourceEntityType,
                sourceEntityId,
                normalizeQ(q),
                pageable
        );
    }

    @Transactional(readOnly = true)
    public LogisticsDocument get(UUID id) {
        return documentRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Logistics document not found"));
    }

    @Transactional
    public LogisticsDocument generate(
            UUID organisationId,
            LogisticsDocumentKind kind,
            LogisticsSourceEntityType sourceType,
            UUID sourceId,
            UUID actorUserId,
            boolean forceNewVersion
    ) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
        if (kind == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "documentKind is required");
        }
        if (sourceType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "sourceEntityType is required");
        }
        if (sourceId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "sourceEntityId is required");
        }

        Organisation organisation = organisationRepository.findById(organisationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organisation not found"));

        if (!forceNewVersion) {
            var latest = documentRepository.findTopByOrganisationIdAndDocumentKindAndSourceEntityTypeAndSourceEntityIdAndDeletedAtIsNullOrderByVersionNoDesc(
                    organisationId, kind, sourceType, sourceId
            );
            if (latest.isPresent()) {
                LogisticsDocument existing = latest.get();
                if (existing.getStatus() == LogisticsDocumentStatus.ISSUED
                        || existing.getStatus() == LogisticsDocumentStatus.VALIDATED
                        || existing.getStatus() == LogisticsDocumentStatus.SIGNED) {
                    return existing;
                }
            }
        }

        LogisticsDocumentResolvedSource resolved = sourceLoader.resolve(kind, sourceType, sourceId);
        UUID resolvedOrg = resolved.organisationId() != null ? resolved.organisationId() : organisationId;
        if (!resolvedOrg.equals(organisationId)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Source belongs to another organisation"
            );
        }

        int nextVersion = documentRepository
                .findTopByOrganisationIdAndDocumentKindAndSourceEntityTypeAndSourceEntityIdAndDeletedAtIsNullOrderByVersionNoDesc(
                        organisationId, kind, sourceType, sourceId
                )
                .map(d -> d.getVersionNo() + 1)
                .orElse(1);

        String documentNumber = nextDocumentNumber();
        Instant issuedAt = Instant.now();
        byte[] logo = loadOrganisationLogo(organisation);

        byte[] pdf = pdfGenerator.generate(
                organisation,
                logo,
                kind,
                documentNumber,
                issuedAt,
                resolved,
                "",
                ""
        );

        String filename = documentNumber + ".pdf";
        StoredFile stored = fileStorageService.storeGeneratedBytes(
                pdf,
                filename,
                "application/pdf",
                "logistics-documents"
        );

        LogisticsDocument document = new LogisticsDocument();
        document.setOrganisationId(organisationId);
        document.setNumber(documentNumber);
        document.setDocumentKind(kind);
        document.setSourceEntityType(sourceType);
        document.setSourceEntityId(sourceId);
        document.setSourceNumber(resolved.sourceNumber());
        document.setTitle(resolved.title());
        document.setStatus(LogisticsDocumentStatus.ISSUED);
        document.setVersionNo(nextVersion);
        document.setFileId(stored.getId());
        document.setWarehouseId(resolved.warehouseId());
        document.setIssuedAt(issuedAt);
        document.setIssuedByUserId(actorUserId);
        document.setMetadataJson(writeJson(resolved.metadata()));
        return documentRepository.save(document);
    }

    @Transactional
    public LogisticsDocument validate(UUID id, UUID actorUserId) {
        LogisticsDocument document = get(id);
        if (document.getStatus() == LogisticsDocumentStatus.VOID
                || document.getStatus() == LogisticsDocumentStatus.ARCHIVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot validate document in status " + document.getStatus());
        }
        document.setStatus(LogisticsDocumentStatus.VALIDATED);
        document.setValidatedAt(Instant.now());
        document.setValidatedByUserId(actorUserId);
        return documentRepository.save(document);
    }

    @Transactional
    public LogisticsDocument sign(UUID id, String signedByName, String signatureNote, UUID actorUserId) {
        LogisticsDocument document = get(id);
        if (document.getStatus() == LogisticsDocumentStatus.VOID) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Cannot sign a void document");
        }
        if (signedByName == null || signedByName.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "signedByName is required");
        }
        document.setStatus(LogisticsDocumentStatus.SIGNED);
        document.setSignedAt(Instant.now());
        document.setSignedByName(signedByName.trim());
        document.setSignatureNote(signatureNote != null ? signatureNote.trim() : "");
        document.setValidatedAt(document.getValidatedAt() != null ? document.getValidatedAt() : Instant.now());
        document.setValidatedByUserId(document.getValidatedByUserId() != null ? document.getValidatedByUserId() : actorUserId);
        return documentRepository.save(document);
    }

    @Transactional
    public LogisticsDocument archive(UUID id) {
        LogisticsDocument document = get(id);
        document.setStatus(LogisticsDocumentStatus.ARCHIVED);
        document.setArchivedAt(Instant.now());
        return documentRepository.save(document);
    }

    @Transactional
    public LogisticsDocument voidDocument(UUID id) {
        LogisticsDocument document = get(id);
        document.setStatus(LogisticsDocumentStatus.VOID);
        return documentRepository.save(document);
    }

    @Transactional
    public LogisticsDocumentAttachment addAttachment(UUID documentId, UUID fileId, String label) {
        LogisticsDocument document = get(documentId);
        if (fileId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "fileId is required");
        }
        fileStorageService.get(fileId);

        LogisticsDocumentAttachment attachment = new LogisticsDocumentAttachment();
        attachment.setOrganisationId(document.getOrganisationId());
        attachment.setDocumentId(documentId);
        attachment.setFileId(fileId);
        attachment.setLabel(label != null ? label.trim() : "");
        return attachmentRepository.save(attachment);
    }

    @Transactional(readOnly = true)
    public List<LogisticsDocumentAttachment> listAttachments(UUID documentId) {
        get(documentId);
        return attachmentRepository.findByDocumentIdAndDeletedAtIsNullOrderByCreatedAtAsc(documentId);
    }

    @Transactional(readOnly = true)
    public List<LogisticsDocumentTemplate> listTemplates(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
        return templateRepository.findByOrganisationIdAndDeletedAtIsNullOrderByDocumentKindAscNameAsc(organisationId);
    }

    @Transactional
    public LogisticsDocumentTemplate upsertTemplate(
            UUID organisationId,
            String code,
            LogisticsDocumentKind documentKind,
            String name,
            String description,
            boolean active,
            String bodyTemplate
    ) {
        if (organisationId == null || code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId and code are required");
        }
        if (documentKind == null || name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "documentKind and name are required");
        }

        LogisticsDocumentTemplate template = templateRepository
                .findByOrganisationIdAndCodeAndDeletedAtIsNull(organisationId, code.trim())
                .orElseGet(LogisticsDocumentTemplate::new);

        template.setOrganisationId(organisationId);
        template.setCode(code.trim());
        template.setDocumentKind(documentKind);
        template.setName(name.trim());
        template.setDescription(description != null ? description.trim() : "");
        template.setActive(active);
        template.setBodyTemplate(bodyTemplate != null ? bodyTemplate : "");
        return templateRepository.save(template);
    }

    private String nextDocumentNumber() {
        long next = documentRepository.findMaxNumberSequence() + 1;
        return String.format(Locale.ROOT, "LDOC-%05d", next);
    }

    private byte[] loadOrganisationLogo(Organisation organisation) {
        UUID logoId = parseFileId(organisation.getLogoUrl());
        if (logoId == null) {
            return null;
        }
        try {
            return fileStorageService.readBytes(logoId);
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static UUID parseFileId(String logoUrl) {
        if (logoUrl == null || logoUrl.isBlank()) {
            return null;
        }
        String prefix = "/api/v1/files/";
        int idx = logoUrl.indexOf(prefix);
        if (idx < 0) {
            return null;
        }
        String idPart = logoUrl.substring(idx + prefix.length()).trim();
        int slash = idPart.indexOf('/');
        if (slash >= 0) {
            idPart = idPart.substring(0, slash);
        }
        try {
            return UUID.fromString(idPart);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            return "{}";
        }
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }
}