package com.company.application.logisticsdoc.web;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;
import com.company.application.logisticsdoc.LogisticsDocument;
import com.company.application.logisticsdoc.LogisticsDocumentAttachment;
import com.company.application.logisticsdoc.LogisticsDocumentKind;
import com.company.application.logisticsdoc.LogisticsDocumentService;
import com.company.application.logisticsdoc.LogisticsDocumentStatus;
import com.company.application.logisticsdoc.LogisticsDocumentTemplate;
import com.company.application.logisticsdoc.LogisticsSourceEntityType;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.AddAttachmentRequest;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.AttachmentResponse;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.GenerateLogisticsDocumentRequest;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.LogisticsDocumentResponse;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.SignLogisticsDocumentRequest;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.TemplateResponse;
import com.company.application.logisticsdoc.web.LogisticsDocumentDtos.UpsertTemplateRequest;

@RestController
@RequestMapping("/api/v1/logistics-documents")
public class LogisticsDocumentController {

    private final LogisticsDocumentService logisticsDocumentService;

    public LogisticsDocumentController(LogisticsDocumentService logisticsDocumentService) {
        this.logisticsDocumentService = logisticsDocumentService;
    }

    @GetMapping("/kinds")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_READ + "')")
    public List<Map<String, String>> kinds() {
        return Arrays.stream(LogisticsDocumentKind.values())
                .map(k -> Map.of("code", k.name(), "title", k.getTitleFr()))
                .toList();
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_READ + "')")
    @Transactional(readOnly = true)
    public Page<LogisticsDocumentResponse> list(
            @RequestParam UUID organisationId,
            @RequestParam(required = false) LogisticsDocumentKind kind,
            @RequestParam(required = false) LogisticsDocumentStatus status,
            @RequestParam(required = false) LogisticsSourceEntityType sourceEntityType,
            @RequestParam(required = false) UUID sourceEntityId,
            @RequestParam(required = false) String q,
            @PageableDefault(size = 20, sort = "issuedAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return logisticsDocumentService
                .search(organisationId, kind, status, sourceEntityType, sourceEntityId, q, pageable)
                .map(LogisticsDocumentResponse::from);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_READ + "')")
    @Transactional(readOnly = true)
    public LogisticsDocumentResponse get(@PathVariable UUID id) {
        return LogisticsDocumentResponse.from(logisticsDocumentService.get(id));
    }

    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_GENERATE + "')")
    public LogisticsDocumentResponse generate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody GenerateLogisticsDocumentRequest request
    ) {
        UUID actorId = principal != null && principal.getUser() != null ? principal.getUser().getId() : null;
        LogisticsDocument document = logisticsDocumentService.generate(
                request.organisationId(),
                request.documentKind(),
                request.sourceEntityType(),
                request.sourceEntityId(),
                actorId,
                Boolean.TRUE.equals(request.forceNewVersion())
        );
        return LogisticsDocumentResponse.from(document);
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_VALIDATE + "')")
    public LogisticsDocumentResponse validate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id
    ) {
        UUID actorId = principal != null && principal.getUser() != null ? principal.getUser().getId() : null;
        return LogisticsDocumentResponse.from(logisticsDocumentService.validate(id, actorId));
    }

    @PostMapping("/{id}/sign")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_VALIDATE + "')")
    public LogisticsDocumentResponse sign(
            @PathVariable UUID id,
            @Valid @RequestBody SignLogisticsDocumentRequest request
    ) {
        return LogisticsDocumentResponse.from(
                logisticsDocumentService.sign(id, request.signedByName(), request.signatureNote(), null)
        );
    }

    @PostMapping("/{id}/archive")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_ARCHIVE + "')")
    public LogisticsDocumentResponse archive(@PathVariable UUID id) {
        return LogisticsDocumentResponse.from(logisticsDocumentService.archive(id));
    }

    @PostMapping("/{id}/void")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_ARCHIVE + "')")
    public LogisticsDocumentResponse voidDocument(@PathVariable UUID id) {
        return LogisticsDocumentResponse.from(logisticsDocumentService.voidDocument(id));
    }

    @GetMapping("/{id}/attachments")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_READ + "')")
    @Transactional(readOnly = true)
    public List<AttachmentResponse> listAttachments(@PathVariable UUID id) {
        List<LogisticsDocumentAttachment> attachments = logisticsDocumentService.listAttachments(id);
        return attachments.stream().map(AttachmentResponse::from).toList();
    }

    @PostMapping("/{id}/attachments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_MANAGE + "')")
    public AttachmentResponse addAttachment(
            @PathVariable UUID id,
            @Valid @RequestBody AddAttachmentRequest request
    ) {
        return AttachmentResponse.from(
                logisticsDocumentService.addAttachment(id, request.fileId(), request.label())
        );
    }

    @GetMapping("/templates")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_READ + "')")
    @Transactional(readOnly = true)
    public List<TemplateResponse> listTemplates(@RequestParam UUID organisationId) {
        return logisticsDocumentService.listTemplates(organisationId).stream()
                .map(TemplateResponse::from)
                .toList();
    }

    @PostMapping("/templates")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_DOC_MANAGE + "')")
    public TemplateResponse upsertTemplate(@Valid @RequestBody UpsertTemplateRequest request) {
        LogisticsDocumentTemplate template = logisticsDocumentService.upsertTemplate(
                request.organisationId(),
                request.code(),
                request.documentKind(),
                request.name(),
                request.description(),
                request.active() == null || request.active(),
                request.bodyTemplate()
        );
        return TemplateResponse.from(template);
    }
}