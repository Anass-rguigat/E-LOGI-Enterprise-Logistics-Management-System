package com.company.application.hr;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;

@Service
public class EmployeeDocumentService {

    private final EmployeeDocumentRepository employeeDocumentRepository;
    private final DocumentTypeService documentTypeService;
    private final EmployeeService employeeService;
    private final FileStorageService fileStorageService;

    public EmployeeDocumentService(
            EmployeeDocumentRepository employeeDocumentRepository,
            DocumentTypeService documentTypeService,
            EmployeeService employeeService,
            FileStorageService fileStorageService
    ) {
        this.employeeDocumentRepository = employeeDocumentRepository;
        this.documentTypeService = documentTypeService;
        this.employeeService = employeeService;
        this.fileStorageService = fileStorageService;
    }

    @Transactional(readOnly = true)
    public List<EmployeeDocument> listForEmployee(UUID employeeId) {
        employeeService.get(employeeId);
        return employeeDocumentRepository.findByEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(employeeId);
    }

    @Transactional(readOnly = true)
    public List<EmployeeDocument> search(UUID employeeId, UUID documentTypeId) {
        if (employeeId != null) {
            employeeService.get(employeeId);
        }
        if (documentTypeId != null) {
            documentTypeService.get(documentTypeId);
        }
        return employeeDocumentRepository.search(employeeId, documentTypeId);
    }

    @Transactional(readOnly = true)
    public EmployeeDocument get(UUID employeeId, UUID documentId) {
        employeeService.get(employeeId);
        EmployeeDocument doc = employeeDocumentRepository.findByIdAndDeletedAtIsNull(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee document not found"));
        if (!doc.getEmployeeId().equals(employeeId)) {
            throw new ResourceNotFoundException("Employee document not found");
        }
        return doc;
    }

    @Transactional
    public EmployeeDocument upload(
            UUID employeeId,
            UUID documentTypeId,
            MultipartFile file,
            String title,
            String documentNumber,
            LocalDate issuedOn,
            LocalDate expiresOn,
            String notes,
            UUID uploadedByUserId
    ) {
        employeeService.get(employeeId);
        DocumentType type = documentTypeService.get(documentTypeId);
        if (!type.isActive()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Document type is inactive");
        }
        validateDates(issuedOn, expiresOn);

        // Size, MIME allowlist, and magic-byte checks run inside FileStorageService.
        Set<String> allowed = documentTypeService.parseAllowedTypes(type);
        long maxSize = documentTypeService.effectiveMaxSize(type);
        StoredFile stored = fileStorageService.storeDocumentOrImage(file, allowed, maxSize);

        EmployeeDocument doc = new EmployeeDocument();
        doc.setEmployeeId(employeeId);
        doc.setDocumentTypeId(type.getId());
        doc.setFileId(stored.getId());
        doc.setTitle(blankToNull(title));
        // Document number is always generated server-side (client value ignored).
        doc.setDocumentNumber(nextDocumentNumber());
        doc.setIssuedOn(issuedOn);
        doc.setExpiresOn(expiresOn);
        doc.setNotes(notes == null ? "" : notes.trim());
        doc.setUploadedByUserId(uploadedByUserId);
        return employeeDocumentRepository.save(doc);
    }

    @Transactional
    public EmployeeDocument update(UUID employeeId, UUID documentId, UpdateEmployeeDocumentCommand command) {
        EmployeeDocument doc = get(employeeId, documentId);
        if (command.title() != null) {
            doc.setTitle(blankToNull(command.title()));
        }
        if (command.documentNumber() != null) {
            doc.setDocumentNumber(blankToNull(command.documentNumber()));
        }
        if (command.issuedOn() != null) {
            doc.setIssuedOn(command.issuedOn());
        }
        if (command.expiresOn() != null) {
            doc.setExpiresOn(command.expiresOn());
        }
        validateDates(doc.getIssuedOn(), doc.getExpiresOn());
        if (command.notes() != null) {
            doc.setNotes(command.notes().trim());
        }
        return employeeDocumentRepository.save(doc);
    }

    @Transactional
    public void softDelete(UUID employeeId, UUID documentId) {
        EmployeeDocument doc = get(employeeId, documentId);
        // Soft-delete keeps the file_id FK (RESTRICT). Bytes stay until a retention purge.
        doc.setDeletedAt(Instant.now());
        employeeDocumentRepository.save(doc);
    }

    @Transactional(readOnly = true)
    public StoredFile getFileMeta(UUID fileId) {
        return fileStorageService.get(fileId);
    }

    private String nextDocumentNumber() {
        long next = employeeDocumentRepository.findMaxDocumentSequence() + 1;
        String candidate = String.format(Locale.ROOT, "DOC-%05d", next);
        while (employeeDocumentRepository.existsByDocumentNumberIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "DOC-%05d", next);
        }
        return candidate;
    }

    private static void validateDates(LocalDate issuedOn, LocalDate expiresOn) {
        if (issuedOn != null && expiresOn != null && expiresOn.isBefore(issuedOn)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Expiry date must be on or after issue date"
            );
        }
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
