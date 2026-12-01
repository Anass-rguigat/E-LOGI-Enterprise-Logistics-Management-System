package com.company.application.hr.web;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.hr.CreateDocumentTypeCommand;
import com.company.application.hr.DocumentTypeService;
import com.company.application.hr.UpdateDocumentTypeCommand;

@RestController
@RequestMapping("/api/v1/document-types")
public class DocumentTypeController {

    private final DocumentTypeService documentTypeService;

    public DocumentTypeController(DocumentTypeService documentTypeService) {
        this.documentTypeService = documentTypeService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.DOCUMENT_TYPE_READ + "')")
    @Transactional(readOnly = true)
    public Page<DocumentTypeResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @PageableDefault(size = 50, sort = "name", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return documentTypeService.search(q, active, pageable).map(DocumentTypeResponse::from);
    }

    @GetMapping("/active")
    @PreAuthorize(
            "hasAuthority('" + Permissions.DOCUMENT_TYPE_READ + "') or hasAuthority('"
                    + Permissions.EMPLOYEE_DOCUMENT_CREATE + "') or hasAuthority('"
                    + Permissions.EMPLOYEE_DOCUMENT_READ + "')"
    )
    @Transactional(readOnly = true)
    public List<DocumentTypeResponse> listActive() {
        return documentTypeService.listActive().stream().map(DocumentTypeResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.DOCUMENT_TYPE_CREATE + "')")
    public DocumentTypeResponse create(@Valid @RequestBody DocumentTypeRequest request) {
        return DocumentTypeResponse.from(documentTypeService.create(toCreate(request)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.DOCUMENT_TYPE_READ + "')")
    @Transactional(readOnly = true)
    public DocumentTypeResponse get(@PathVariable java.util.UUID id) {
        return DocumentTypeResponse.from(documentTypeService.get(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.DOCUMENT_TYPE_UPDATE + "')")
    public DocumentTypeResponse update(
            @PathVariable java.util.UUID id,
            @Valid @RequestBody DocumentTypeRequest request
    ) {
        return DocumentTypeResponse.from(documentTypeService.update(id, toUpdate(request)));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.DOCUMENT_TYPE_DELETE + "')")
    public void delete(@PathVariable java.util.UUID id) {
        documentTypeService.softDelete(id);
    }

    private static CreateDocumentTypeCommand toCreate(DocumentTypeRequest r) {
        return new CreateDocumentTypeCommand(
                r.code(), r.name(), r.description(), r.required(),
                r.maxSizeBytes(), r.allowedContentTypes(), r.active()
        );
    }

    private static UpdateDocumentTypeCommand toUpdate(DocumentTypeRequest r) {
        return new UpdateDocumentTypeCommand(
                r.code(), r.name(), r.description(), r.required(),
                r.maxSizeBytes(), r.allowedContentTypes(), r.active()
        );
    }
}
