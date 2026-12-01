package com.company.application.hr.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;
import com.company.application.hr.DocumentType;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeDocument;

public record EmployeeDocumentResponse(
        UUID id,
        UUID employeeId,
        String employeeNumber,
        String employeeName,
        UUID documentTypeId,
        String documentTypeCode,
        String documentTypeName,
        UUID fileId,
        String fileUrl,
        String originalFilename,
        String contentType,
        long sizeBytes,
        String title,
        String documentNumber,
        LocalDate issuedOn,
        LocalDate expiresOn,
        String notes,
        UUID uploadedByUserId,
        Instant createdAt,
        Instant updatedAt
) {
    public static EmployeeDocumentResponse from(
            EmployeeDocument doc,
            DocumentType type,
            StoredFile file,
            Employee employee
    ) {
        String employeeName = null;
        String employeeNumber = null;
        if (employee != null) {
            employeeNumber = employee.getEmployeeNumber();
            employeeName = (employee.getFirstName() + " " + employee.getLastName()).trim();
        }
        return new EmployeeDocumentResponse(
                doc.getId(),
                doc.getEmployeeId(),
                employeeNumber,
                employeeName,
                doc.getDocumentTypeId(),
                type != null ? type.getCode() : null,
                type != null ? type.getName() : null,
                doc.getFileId(),
                FileStorageService.publicUrl(doc.getFileId()),
                file != null ? file.getOriginalFilename() : null,
                file != null ? file.getContentType() : null,
                file != null ? file.getSizeBytes() : 0L,
                doc.getTitle(),
                doc.getDocumentNumber(),
                doc.getIssuedOn(),
                doc.getExpiresOn(),
                doc.getNotes(),
                doc.getUploadedByUserId(),
                doc.getCreatedAt(),
                doc.getUpdatedAt()
        );
    }

    public static EmployeeDocumentResponse from(EmployeeDocument doc, DocumentType type, StoredFile file) {
        return from(doc, type, file, null);
    }
}
