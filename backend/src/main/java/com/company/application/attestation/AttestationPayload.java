package com.company.application.attestation;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Extra fields filled by the user when generating an attestation.
 * Unused fields for a given type may be null.
 */
public record AttestationPayload(
        String issuePlace,
        LocalDate issueDate,
        String purpose,
        String destinataire,
        BigDecimal salaryAmount,
        String salaryCurrency,
        String salaryPeriod,
        String benefitsDescription,
        LocalDate periodFrom,
        LocalDate periodTo,
        String leaveTypeLabel,
        String functionTitle,
        String functionDescription,
        String stageSchool,
        String stageSupervisor,
        String endReason,
        Integer seniorityYears,
        Integer seniorityMonths,
        LocalDate returnDate,
        String signatoryName,
        String signatoryTitle,
        String customNotes
) {
}
