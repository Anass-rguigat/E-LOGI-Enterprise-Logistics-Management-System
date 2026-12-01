package com.company.application.hr.web;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.files.StoredFile;
import com.company.application.hr.DocumentType;
import com.company.application.hr.DocumentTypeRepository;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeDocument;
import com.company.application.hr.EmployeeDocumentService;
import com.company.application.hr.EmployeeRepository;

@RestController
@RequestMapping("/api/v1/employee-documents")
public class EmployeeDocumentsQueryController {

    private final EmployeeDocumentService employeeDocumentService;
    private final DocumentTypeRepository documentTypeRepository;
    private final EmployeeRepository employeeRepository;

    public EmployeeDocumentsQueryController(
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
    public List<EmployeeDocumentResponse> search(
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID documentTypeId
    ) {
        List<EmployeeDocument> docs = employeeDocumentService.search(employeeId, documentTypeId);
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
