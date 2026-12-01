package com.company.application.attestation.web;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.attestation.Attestation;
import com.company.application.attestation.AttestationPayload;
import com.company.application.attestation.AttestationService;
import com.company.application.attestation.AttestationType;
import com.company.application.authentication.AuthenticatedUser;
import com.company.application.authorization.Permissions;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;

@RestController
@RequestMapping("/api/v1/attestations")
public class AttestationController {

    private final AttestationService attestationService;
    private final EmployeeRepository employeeRepository;

    public AttestationController(
            AttestationService attestationService,
            EmployeeRepository employeeRepository
    ) {
        this.attestationService = attestationService;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping("/types")
    @PreAuthorize(
            "hasAuthority('" + Permissions.ATTESTATION_READ + "') or hasAuthority('"
                    + Permissions.ATTESTATION_GENERATE + "')"
    )
    public List<Map<String, String>> types() {
        return Arrays.stream(AttestationType.values())
                .map(t -> Map.of("code", t.name(), "title", t.getTitle()))
                .toList();
    }

    @GetMapping
    @PreAuthorize(
            "hasAuthority('" + Permissions.ATTESTATION_READ + "') or hasAuthority('"
                    + Permissions.ATTESTATION_GENERATE + "')"
    )
    @Transactional(readOnly = true)
    public Page<AttestationResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) AttestationType type,
            @RequestParam(required = false) UUID employeeId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<Attestation> page = attestationService.search(q, type, employeeId, pageable);
        Map<UUID, Employee> employees = loadEmployees(page.getContent());
        return page.map(a -> AttestationResponse.from(a, employees.get(a.getEmployeeId())));
    }

    @GetMapping("/{id}")
    @PreAuthorize(
            "hasAuthority('" + Permissions.ATTESTATION_READ + "') or hasAuthority('"
                    + Permissions.ATTESTATION_GENERATE + "')"
    )
    @Transactional(readOnly = true)
    public AttestationResponse get(@PathVariable UUID id) {
        Attestation attestation = attestationService.get(id);
        Employee employee = employeeRepository.findById(attestation.getEmployeeId()).orElse(null);
        return AttestationResponse.from(attestation, employee);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.ATTESTATION_GENERATE + "')")
    public AttestationResponse generate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody GenerateAttestationRequest request
    ) {
        AttestationPayload payload = new AttestationPayload(
                request.issuePlace(),
                request.issueDate(),
                request.purpose(),
                request.destinataire(),
                request.salaryAmount(),
                request.salaryCurrency(),
                request.salaryPeriod(),
                request.benefitsDescription(),
                request.periodFrom(),
                request.periodTo(),
                request.leaveTypeLabel(),
                request.functionTitle(),
                request.functionDescription(),
                request.stageSchool(),
                request.stageSupervisor(),
                request.endReason(),
                request.seniorityYears(),
                request.seniorityMonths(),
                request.returnDate(),
                request.signatoryName(),
                request.signatoryTitle(),
                request.customNotes()
        );
        UUID actorId = principal != null && principal.getUser() != null
                ? principal.getUser().getId()
                : null;
        Attestation attestation = attestationService.generate(
                actorId, request.employeeId(), request.attestationType(), payload);
        Employee employee = employeeRepository.findById(attestation.getEmployeeId()).orElse(null);
        return AttestationResponse.from(attestation, employee);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.ATTESTATION_GENERATE + "')")
    public void delete(@PathVariable UUID id) {
        attestationService.softDelete(id);
    }

    private Map<UUID, Employee> loadEmployees(List<Attestation> attestations) {
        Set<UUID> ids = attestations.stream().map(Attestation::getEmployeeId).collect(Collectors.toSet());
        Map<UUID, Employee> map = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Employee e : employeeRepository.findAllById(ids)) {
                map.put(e.getId(), e);
            }
        }
        return map;
    }
}
