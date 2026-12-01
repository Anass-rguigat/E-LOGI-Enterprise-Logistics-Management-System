package com.company.application.attestation;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AttestationRepository extends JpaRepository<Attestation, UUID> {

    Optional<Attestation> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByReferenceIgnoreCaseAndDeletedAtIsNull(String reference);

    @Query(value = """
            select coalesce(max(cast(substring(reference from 5) as integer)), 0)
            from attestations
            where reference ~ '^ATT-[0-9]+$'
            """, nativeQuery = true)
    long findMaxReferenceSequence();

    @Query("""
            select a from Attestation a
            join com.company.application.hr.Employee e on e.id = a.employeeId
            where a.deletedAt is null
              and e.deletedAt is null
              and (:type is null or a.attestationType = :type)
              and (:employeeId is null or a.employeeId = :employeeId)
              and (
                :q is null or :q = ''
                or lower(a.reference) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.firstName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.lastName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.employeeNumber) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Attestation> search(
            @Param("q") String q,
            @Param("type") AttestationType type,
            @Param("employeeId") UUID employeeId,
            Pageable pageable
    );
}
