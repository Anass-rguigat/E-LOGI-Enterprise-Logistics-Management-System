package com.company.application.attestation;

import java.time.Instant;
import java.time.LocalDate;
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
import com.company.application.hr.ContractType;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeService;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.DepartmentRepository;
import com.company.application.warehouse.Organisation;
import com.company.application.warehouse.OrganisationService;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.PositionRepository;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;

@Service
public class AttestationService {

    private final AttestationRepository attestationRepository;
    private final EmployeeService employeeService;
    private final OrganisationService organisationService;
    private final PositionRepository positionRepository;
    private final DepartmentRepository departmentRepository;
    private final WarehouseRepository warehouseRepository;
    private final AttestationPdfGenerator pdfGenerator;
    private final FileStorageService fileStorageService;
    private final ObjectMapper objectMapper;

    public AttestationService(
            AttestationRepository attestationRepository,
            EmployeeService employeeService,
            OrganisationService organisationService,
            PositionRepository positionRepository,
            DepartmentRepository departmentRepository,
            WarehouseRepository warehouseRepository,
            AttestationPdfGenerator pdfGenerator,
            FileStorageService fileStorageService,
            ObjectMapper objectMapper
    ) {
        this.attestationRepository = attestationRepository;
        this.employeeService = employeeService;
        this.organisationService = organisationService;
        this.positionRepository = positionRepository;
        this.departmentRepository = departmentRepository;
        this.warehouseRepository = warehouseRepository;
        this.pdfGenerator = pdfGenerator;
        this.fileStorageService = fileStorageService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public Page<Attestation> search(String q, AttestationType type, UUID employeeId, Pageable pageable) {
        return attestationRepository.search(normalizeQ(q), type, employeeId, pageable);
    }

    @Transactional(readOnly = true)
    public Attestation get(UUID id) {
        return attestationRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attestation not found"));
    }

    @Transactional
    public Attestation generate(
            UUID actorUserId,
            UUID employeeId,
            AttestationType type,
            AttestationPayload payload
    ) {
        if (employeeId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "employeeId is required");
        }
        if (type == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "attestationType is required");
        }
        AttestationPayload safePayload = payload == null
                ? new AttestationPayload(
                null, null, null, null, null, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, null, null, null
        )
                : payload;

        validatePayload(type, safePayload);

        Employee employee = employeeService.get(employeeId);
        Organisation organisation = organisationService.getSingleton();
        Warehouse warehouse = resolveWarehouse(employee.getWarehouseId());
        String positionName = resolvePositionName(employee.getPositionId());
        String departmentName = resolveDepartmentName(employee.getDepartmentId());
        String warehouseName = warehouse != null ? warehouse.getName() : null;
        String warehouseCity = warehouse != null ? blankToNull(warehouse.getCity()) : null;

        LocalDate issueDate = safePayload.issueDate() != null ? safePayload.issueDate() : LocalDate.now();
        // Lieu d'émission = ville du warehouse d'affectation de l'employé (norme administrative).
        String issuePlace = blankToNull(firstNonBlank(
                warehouseCity,
                organisation.getCity()
        ));
        String reference = nextReference();
        byte[] logoBytes = loadOrganisationLogo(organisation);

        AttestationDocumentContext context = new AttestationDocumentContext(
                reference,
                type,
                organisation,
                logoBytes,
                employee,
                (employee.getFirstName() + " " + employee.getLastName()).trim(),
                positionName,
                departmentName,
                warehouseName,
                warehouseCity,
                contractLabel(employee.getContractType()),
                issueDate,
                issuePlace,
                safePayload
        );

        byte[] pdf = pdfGenerator.generate(context);
        String filename = "attestation-" + type.name().toLowerCase(Locale.ROOT) + "-" + reference + ".pdf";
        StoredFile stored = fileStorageService.storeGeneratedBytes(
                pdf, filename, "application/pdf", "attestations");

        Attestation attestation = new Attestation();
        attestation.setReference(reference);
        attestation.setAttestationType(type);
        attestation.setEmployeeId(employeeId);
        attestation.setIssueDate(issueDate);
        attestation.setIssuePlace(issuePlace);
        attestation.setPurpose(blankToNull(safePayload.purpose()));
        attestation.setPayloadJson(writePayload(safePayload));
        attestation.setFileId(stored.getId());
        attestation.setGeneratedByUserId(actorUserId);
        return attestationRepository.save(attestation);
    }

    @Transactional
    public void softDelete(UUID id) {
        Attestation attestation = get(id);
        attestation.setDeletedAt(Instant.now());
        attestationRepository.save(attestation);
    }

    private void validatePayload(AttestationType type, AttestationPayload payload) {
        switch (type) {
            case SALAIRE, REMUNERATION -> {
                if (payload.salaryAmount() == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "salaryAmount is required for this attestation");
                }
            }
            case PRESENCE, CONGE -> {
                if (payload.periodFrom() == null || payload.periodTo() == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "periodFrom and periodTo are required");
                }
                if (payload.periodTo().isBefore(payload.periodFrom())) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "periodTo must be on or after periodFrom");
                }
            }
            case STAGE -> {
                if (payload.periodFrom() == null || payload.periodTo() == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "Stage period (periodFrom/periodTo) is required");
                }
            }
            case REPRISE_TRAVAIL -> {
                if (payload.returnDate() == null && payload.periodFrom() == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "returnDate is required for reprise du travail");
                }
            }
            default -> {
                // other types rely on employee master data
            }
        }
    }

    private String nextReference() {
        long next = attestationRepository.findMaxReferenceSequence() + 1;
        String candidate = String.format(Locale.ROOT, "ATT-%05d", next);
        while (attestationRepository.existsByReferenceIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "ATT-%05d", next);
        }
        return candidate;
    }

    private String resolvePositionName(UUID positionId) {
        if (positionId == null) {
            return null;
        }
        return positionRepository.findByIdAndDeletedAtIsNull(positionId).map(Position::getName).orElse(null);
    }

    private String resolveDepartmentName(UUID departmentId) {
        if (departmentId == null) {
            return null;
        }
        return departmentRepository.findByIdAndDeletedAtIsNull(departmentId).map(Department::getName).orElse(null);
    }

    private Warehouse resolveWarehouse(UUID warehouseId) {
        if (warehouseId == null) {
            return null;
        }
        return warehouseRepository.findByIdAndDeletedAtIsNull(warehouseId).orElse(null);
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

    private static String contractLabel(ContractType type) {
        if (type == null) {
            return "à durée indéterminée";
        }
        return switch (type) {
            case PERMANENT -> "à durée indéterminée (CDI)";
            case FIXED_TERM -> "à durée déterminée (CDD)";
            case TEMPORARY -> "temporaire";
            case INTERN -> "de stage";
            case CONTRACTOR -> "de prestation / contractor";
        };
    }

    private String writePayload(AttestationPayload payload) {
        try {
            return objectMapper.writeValueAsString(payload);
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

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static String firstNonBlank(String... values) {
        if (values == null) {
            return null;
        }
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return null;
    }
}
