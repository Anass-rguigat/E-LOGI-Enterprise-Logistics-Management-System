package com.company.application.hr.web;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.company.application.files.FileStorageService;
import com.company.application.hr.ContractType;
import com.company.application.hr.Employee;
import com.company.application.hr.EmploymentStatus;
import com.company.application.hr.Gender;
import com.company.application.warehouse.Department;
import com.company.application.warehouse.Position;
import com.company.application.warehouse.ShiftPattern;
import com.company.application.warehouse.Warehouse;

public record EmployeeResponse(
        UUID id,
        String employeeNumber,
        String firstName,
        String lastName,
        String maidenName,
        String email,
        String personalEmail,
        String phone,
        String mobile,
        LocalDate dateOfBirth,
        Gender gender,
        String nationalId,
        String nationality,
        String addressLine1,
        String addressLine2,
        String city,
        String region,
        String postalCode,
        String countryCode,
        LocalDate hireDate,
        LocalDate terminationDate,
        ContractType contractType,
        EmploymentStatus employmentStatus,
        UUID warehouseId,
        String warehouseCode,
        String warehouseName,
        UUID departmentId,
        String departmentCode,
        String departmentName,
        UUID positionId,
        String positionCode,
        String positionName,
        UUID managerEmployeeId,
        ShiftPattern shiftPattern,
        String workSchedule,
        String notes,
        UUID photoFileId,
        String photoUrl,
        UUID userId,
        boolean userLinked,
        Instant createdAt,
        Instant updatedAt
) {
    public static EmployeeResponse from(Employee e) {
        return from(e, null, null, null);
    }

    public static EmployeeResponse from(
            Employee e,
            Warehouse warehouse,
            Department department,
            Position position
    ) {
        String photoUrl = e.getPhotoFileId() == null
                ? null
                : FileStorageService.publicUrl(e.getPhotoFileId());
        return new EmployeeResponse(
                e.getId(),
                e.getEmployeeNumber(),
                e.getFirstName(),
                e.getLastName(),
                e.getMaidenName(),
                e.getEmail(),
                e.getPersonalEmail(),
                e.getPhone(),
                e.getMobile(),
                e.getDateOfBirth(),
                e.getGender(),
                e.getNationalId(),
                e.getNationality(),
                e.getAddressLine1(),
                e.getAddressLine2(),
                e.getCity(),
                e.getRegion(),
                e.getPostalCode(),
                e.getCountryCode(),
                e.getHireDate(),
                e.getTerminationDate(),
                e.getContractType(),
                e.getEmploymentStatus(),
                e.getWarehouseId(),
                warehouse != null ? warehouse.getCode() : null,
                warehouse != null ? warehouse.getName() : null,
                e.getDepartmentId(),
                department != null ? department.getCode() : null,
                department != null ? department.getName() : null,
                e.getPositionId(),
                position != null ? position.getCode() : null,
                position != null ? position.getName() : null,
                e.getManagerEmployeeId(),
                e.getShiftPattern(),
                e.getWorkSchedule(),
                e.getNotes(),
                e.getPhotoFileId(),
                photoUrl,
                e.getUserId(),
                e.getUserId() != null,
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }
}
