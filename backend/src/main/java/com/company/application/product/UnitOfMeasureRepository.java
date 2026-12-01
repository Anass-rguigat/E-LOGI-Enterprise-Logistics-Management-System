package com.company.application.product;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UnitOfMeasureRepository extends JpaRepository<UnitOfMeasure, UUID> {

    Optional<UnitOfMeasure> findByIdAndDeletedAtIsNull(UUID id);

    Optional<UnitOfMeasure> findByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByCodeIgnoreCaseAndDeletedAtIsNull(String code);

    boolean existsByCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(String code, UUID id);

    List<UnitOfMeasure> findByActiveTrueAndDeletedAtIsNullOrderByCodeAsc();

    @Query("""
            select u from UnitOfMeasure u
            where u.deletedAt is null
              and (:active is null or u.active = :active)
              and (
                :q is null or :q = ''
                or lower(u.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(u.name) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<UnitOfMeasure> search(
            @Param("q") String q,
            @Param("active") Boolean active,
            Pageable pageable
    );
}
