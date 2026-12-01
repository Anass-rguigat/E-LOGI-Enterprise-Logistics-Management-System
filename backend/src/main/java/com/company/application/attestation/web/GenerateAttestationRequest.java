package com.company.application.attestation.web;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import com.company.application.attestation.AttestationType;

public record GenerateAttestationRequest(
        @NotNull UUID employeeId,
        @NotNull AttestationType attestationType,
        @Size(max = 120) String issuePlace,
        LocalDate issueDate,
        @Size(max = 500) String purpose,
        @Size(max = 200) String destinataire,
        BigDecimal salaryAmount,
        @Size(max = 8) String salaryCurrency,
        @Size(max = 80) String salaryPeriod,
        @Size(max = 1000) String benefitsDescription,
        LocalDate periodFrom,
        LocalDate periodTo,
        @Size(max = 120) String leaveTypeLabel,
        @Size(max = 200) String functionTitle,
        @Size(max = 2000) String functionDescription,
        @Size(max = 200) String stageSchool,
        @Size(max = 200) String stageSupervisor,
        @Size(max = 500) String endReason,
        Integer seniorityYears,
        Integer seniorityMonths,
        LocalDate returnDate,
        @Size(max = 200) String signatoryName,
        @Size(max = 200) String signatoryTitle,
        @Size(max = 2000) String customNotes
) {
}
