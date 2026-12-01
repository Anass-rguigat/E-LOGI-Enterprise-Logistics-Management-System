package com.company.application.hr.web;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import jakarta.validation.Valid;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;
import com.company.application.files.StoredFile;
import com.company.application.hr.DocumentType;
import com.company.application.hr.DocumentTypeRepository;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeDocument;
import com.company.application.hr.EmployeeDocumentService;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.UpdateEmployeeDocumentCommand;

@RestController
@RequestMapping("/api/v1/employees/{employeeId}/documents")
public class EmployeeDocumentController {

    private final EmployeeDocumentService employeeDocumentService;
    private final DocumentTypeRepository documentTypeRepository;
    private final EmployeeRepository employeeRepository;

    public EmployeeDocumentController(
            EmployeeDocumentService employeeDocumentService,
            DocumentTypeRepository documentTypeRepository,
            EmployeeRepository employeeRepository
    ) {
        this.employeeDocumentService = employeeDocumentService;
        this.documentTypeRepository = documentTypeRepository;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_DOCUMENT_READ + "')")
    @Transactional(readOnly = true)
    public List<EmployeeDocumentResponse> list(@PathVariable UUID employeeId) {
        List<EmployeeDocument> docs = employeeDocumentService.listForEmployee(employeeId);
        return toResponses(docs);
    }

    @GetMapping("/{documentId}")
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_DOCUMENT_READ + "')")
    @Transactional(readOnly = true)
    public EmployeeDocumentResponse get(@PathVariable UUID employeeId, @PathVariable UUID documentId) {
        EmployeeDocument doc = employeeDocumentService.get(employeeId, documentId);
        return toResponses(List.of(doc)).getFirst();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_DOCUMENT_CREATE + "')")
    public EmployeeDocumentResponse upload(
            @PathVariable UUID employeeId,
            @RequestParam UUID documentTypeId,
            @RequestPart("file") MultipartFile file,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String documentNumber,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate issuedOn,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expiresOn,
            @RequestParam(required = false) String notes,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        UUID uploader = principal != null && principal.getUser() != null
                ? principal.getUser().getId()
                : null;
        EmployeeDocument doc = employeeDocumentService.upload(
                employeeId,
                documentTypeId,
                file,
                title,
                documentNumber,
                issuedOn,
                expiresOn,
                notes,
                uploader
        );
        return toResponses(List.of(doc)).getFirst();
    }

    @PutMapping("/{documentId}")
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_DOCUMENT_UPDATE + "')")
    public EmployeeDocumentResponse update(
            @PathVariable UUID employeeId,
            @PathVariable UUID documentId,
            @Valid @RequestBody EmployeeDocumentUpdateRequest request
    ) {
        EmployeeDocument doc = employeeDocumentService.update(
                employeeId,
                documentId,
                new UpdateEmployeeDocumentCommand(
                        request.title(),
                        request.documentNumber(),
                        request.issuedOn(),
                        request.expiresOn(),
                        request.notes()
                )
        );
        return toResponses(List.of(doc)).getFirst();
    }

    @DeleteMapping("/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.EMPLOYEE_DOCUMENT_DELETE + "')")
    public void delete(@PathVariable UUID employeeId, @PathVariable UUID documentId) {
        employeeDocumentService.softDelete(employeeId, documentId);
    }

    private List<EmployeeDocumentResponse> toResponses(List<EmployeeDocument> docs) {
        Set<UUID> typeIds = docs.stream().map(EmployeeDocument::getDocumentTypeId).collect(Collectors.toSet());
        Set<UUID> employeeIds = docs.stream().map(EmployeeDocument::getEmployeeId).collect(Collectors.toSet());
        Map<UUID, DocumentType> types = documentTypeRepository.findAllById(typeIds).stream()
                .collect(Collectors.toMap(DocumentType::getId, Function.identity()));
        Map<UUID, Employee> employees = employeeRepository.findAllById(employeeIds).stream()
                .collect(Collectors.toMap(Employee::getId, Function.identity()));
        return docs.stream()
                .map(doc -> {
                    StoredFile file = employeeDocumentService.getFileMeta(doc.getFileId());
                    return EmployeeDocumentResponse.from(
                            doc,
                            types.get(doc.getDocumentTypeId()),
                            file,
                            employees.get(doc.getEmployeeId())
                    );
                })
                .toList();
    }
}
