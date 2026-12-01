package com.company.application.hr;

import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.files.FileStorageService;

@Service
public class DocumentTypeService {

    private static final Set<String> SUPPORTED_MIME = Set.of(
            "application/pdf",
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/gif"
    );

    private final DocumentTypeRepository documentTypeRepository;
    private final EmployeeDocumentRepository employeeDocumentRepository;
    private final FileStorageService fileStorageService;

    public DocumentTypeService(
            DocumentTypeRepository documentTypeRepository,
            EmployeeDocumentRepository employeeDocumentRepository,
            FileStorageService fileStorageService
    ) {
        this.documentTypeRepository = documentTypeRepository;
        this.employeeDocumentRepository = employeeDocumentRepository;
        this.fileStorageService = fileStorageService;
    }

    @Transactional(readOnly = true)
    public Page<DocumentType> search(String q, Boolean active, Pageable pageable) {
        return documentTypeRepository.search(normalizeQ(q), active, pageable);
    }

    @Transactional(readOnly = true)
    public List<DocumentType> listActive() {
        return documentTypeRepository.findByActiveTrueAndDeletedAtIsNullOrderByNameAsc();
    }

    @Transactional(readOnly = true)
    public DocumentType get(UUID id) {
        return documentTypeRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Document type not found"));
    }

    @Transactional
    public DocumentType create(CreateDocumentTypeCommand command) {
        String code = requireCode(command.code());
        if (documentTypeRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Document type code already exists");
        }
        DocumentType type = new DocumentType();
        type.setCode(code);
        type.setName(requireName(command.name()));
        type.setRequired(false);
        type.setActive(true);
        applyMutable(type, command.description(), null, command.maxSizeBytes(),
                command.allowedContentTypes(), null);
        return documentTypeRepository.save(type);
    }

    @Transactional
    public DocumentType update(UUID id, UpdateDocumentTypeCommand command) {
        DocumentType type = get(id);
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code());
            if (documentTypeRepository.existsByCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(code, id)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Document type code already exists");
            }
            type.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            type.setName(requireName(command.name()));
        }
        applyMutable(type, command.description(), command.required(), command.maxSizeBytes(),
                command.allowedContentTypes(), command.active());
        return documentTypeRepository.save(type);
    }

    @Transactional
    public void softDelete(UUID id) {
        DocumentType type = get(id);
        long inUse = employeeDocumentRepository.countByDocumentTypeIdAndDeletedAtIsNull(id);
        if (inUse > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "Document type is used by " + inUse + " employee document(s); deactivate it instead"
            );
        }
        type.setActive(false);
        type.setDeletedAt(Instant.now());
        documentTypeRepository.save(type);
    }

    public Set<String> parseAllowedTypes(DocumentType type) {
        return parseAllowedTypes(type.getAllowedContentTypes());
    }

    public Set<String> parseAllowedTypes(String raw) {
        if (raw == null || raw.isBlank()) {
            return fileStorageService.defaultDocumentContentTypes();
        }
        Set<String> parsed = Arrays.stream(raw.split(","))
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (parsed.isEmpty()) {
            return fileStorageService.defaultDocumentContentTypes();
        }
        for (String mime : parsed) {
            if (!SUPPORTED_MIME.contains(mime)) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "Unsupported content type in allowlist: " + mime
                );
            }
        }
        return parsed;
    }

    public long effectiveMaxSize(DocumentType type) {
        long global = fileStorageService.maxSizeBytes();
        if (type.getMaxSizeBytes() == null || type.getMaxSizeBytes() <= 0) {
            return global;
        }
        return Math.min(type.getMaxSizeBytes(), global);
    }

    private void applyMutable(
            DocumentType type,
            String description,
            Boolean required,
            Long maxSizeBytes,
            String allowedContentTypes,
            Boolean active
    ) {
        if (description != null) {
            type.setDescription(description.trim());
        }
        if (required != null) {
            type.setRequired(required);
        }
        if (maxSizeBytes != null) {
            if (maxSizeBytes <= 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "maxSizeBytes must be positive");
            }
            if (maxSizeBytes > fileStorageService.maxSizeBytes()) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "maxSizeBytes cannot exceed global limit of " + fileStorageService.maxSizeBytes()
                );
            }
            type.setMaxSizeBytes(maxSizeBytes);
        }
        if (allowedContentTypes != null) {
            Set<String> types = parseAllowedTypes(allowedContentTypes);
            type.setAllowedContentTypes(String.join(",", types));
        }
        if (active != null) {
            type.setActive(active);
        }
    }

    private static String requireCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Code is required");
        }
        String normalized = code.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
        if (normalized.length() > 64 || !normalized.matches("[A-Z0-9_]+")) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Code must be uppercase letters, digits, or underscore (max 64)"
            );
        }
        return normalized;
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Name is required");
        }
        return name.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null) {
            return null;
        }
        String trimmed = q.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
