package com.company.application.attestation.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.attestation.Attestation;
import com.company.application.attestation.AttestationType;
import com.company.application.files.FileStorageService;
import com.company.application.hr.Employee;

public record AttestationResponse(
        UUID id,
        String reference,
        AttestationType attestationType,
        String attestationTitle,
        UUID employeeId,
        String employeeNumber,
        String employeeName,
        LocalDate issueDate,
        String issuePlace,
        String purpose,
        UUID fileId,
        String fileUrl,
        UUID generatedByUserId,
        Instant createdAt,
        Instant updatedAt
) {
    public static AttestationResponse from(Attestation attestation, Employee employee) {
        String employeeName = null;
        String employeeNumber = null;
        if (employee != null) {
            employeeNumber = employee.getEmployeeNumber();
            employeeName = (employee.getFirstName() + " " + employee.getLastName()).trim();
        }
        return new AttestationResponse(
                attestation.getId(),
                attestation.getReference(),
                attestation.getAttestationType(),
                attestation.getAttestationType().getTitle(),
                attestation.getEmployeeId(),
                employeeNumber,
                employeeName,
                attestation.getIssueDate(),
                attestation.getIssuePlace(),
                attestation.getPurpose(),
                attestation.getFileId(),
                FileStorageService.publicUrl(attestation.getFileId()),
                attestation.getGeneratedByUserId(),
                attestation.getCreatedAt(),
                attestation.getUpdatedAt()
        );
    }
}
