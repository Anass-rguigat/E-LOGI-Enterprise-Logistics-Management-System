package com.company.application.product;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UnitConversionRepository extends JpaRepository<UnitConversion, UUID> {

    Optional<UnitConversion> findByIdAndDeletedAtIsNull(UUID id);

    List<UnitConversion> findByDeletedAtIsNullOrderByCreatedAtDesc();

    boolean existsByFromUomIdAndToUomIdAndDeletedAtIsNull(UUID fromUomId, UUID toUomId);

    boolean existsByFromUomIdAndToUomIdAndIdNotAndDeletedAtIsNull(UUID fromUomId, UUID toUomId, UUID id);

    @Query("""
            select c from UnitConversion c
            where c.deletedAt is null
              and (:active is null or c.active = :active)
              and (
                :q is null
                or lower(c.description) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    List<UnitConversion> search(@Param("q") String q, @Param("active") Boolean active);
}
