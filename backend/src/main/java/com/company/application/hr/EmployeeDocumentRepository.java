package com.company.application.hr;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface EmployeeDocumentRepository extends JpaRepository<EmployeeDocument, UUID> {

    Optional<EmployeeDocument> findByIdAndDeletedAtIsNull(UUID id);

    List<EmployeeDocument> findByEmployeeIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID employeeId);

    @Query("""
            select d from EmployeeDocument d
            where d.deletedAt is null
              and (:employeeId is null or d.employeeId = :employeeId)
              and (:documentTypeId is null or d.documentTypeId = :documentTypeId)
            order by d.createdAt desc
            """)
    List<EmployeeDocument> search(
            @org.springframework.data.repository.query.Param("employeeId") UUID employeeId,
            @org.springframework.data.repository.query.Param("documentTypeId") UUID documentTypeId
    );

    long countByDocumentTypeIdAndDeletedAtIsNull(UUID documentTypeId);

    boolean existsByEmployeeIdAndIdAndDeletedAtIsNull(UUID employeeId, UUID id);

    boolean existsByDocumentNumberIgnoreCaseAndDeletedAtIsNull(String documentNumber);

    @Query(value = """
            select coalesce(max(cast(substring(document_number from 5) as bigint)), 0)
            from employee_documents
            where document_number ~ '^DOC-[0-9]+$'
            """, nativeQuery = true)
    long findMaxDocumentSequence();
}
