package com.company.application.hr.web;

import java.time.LocalDate;

import jakarta.validation.constraints.Size;

public record EmployeeDocumentUpdateRequest(
        @Size(max = 200) String title,
        @Size(max = 120) String documentNumber,
        LocalDate issuedOn,
        LocalDate expiresOn,
        String notes
) {
}
