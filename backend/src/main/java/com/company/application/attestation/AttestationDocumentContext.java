package com.company.application.attestation;

import java.time.LocalDate;

import com.company.application.hr.Employee;
import com.company.application.warehouse.Organisation;

public record AttestationDocumentContext(
        String reference,
        AttestationType type,
        Organisation organisation,
        byte[] organisationLogo,
        Employee employee,
        String employeeFullName,
        String positionName,
        String departmentName,
        String warehouseName,
        String warehouseCity,
        String contractLabel,
        LocalDate issueDate,
        String issuePlace,
        AttestationPayload payload
) {
}
