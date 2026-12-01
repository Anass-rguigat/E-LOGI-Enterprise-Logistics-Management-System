package com.company.application.hr;

import java.time.LocalDate;

public record UpdateEmployeeDocumentCommand(
        String title,
        String documentNumber,
        LocalDate issuedOn,
        LocalDate expiresOn,
        String notes
) {
}
