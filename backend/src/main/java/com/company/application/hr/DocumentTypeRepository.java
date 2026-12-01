package com.company.application.hr;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DocumentTypeRepository extends JpaRepository<DocumentType, UUID> {

    Optional<DocumentType> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(String code, UUID id);

    List<DocumentType> findByActiveTrueAndDeletedAtIsNullOrderByNameAsc();

    @Query("""
            select t from DocumentType t
            where t.deletedAt is null
              and (:active is null or t.active = :active)
              and (
                :q is null or :q = ''
                or lower(t.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(t.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<DocumentType> search(
            @Param("q") String q,
            @Param("active") Boolean active,
            Pageable pageable
    );
}
