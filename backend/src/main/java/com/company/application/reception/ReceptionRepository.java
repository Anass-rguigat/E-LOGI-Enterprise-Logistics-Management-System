package com.company.application.reception;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReceptionRepository extends JpaRepository<Reception, UUID> {

    Optional<Reception> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select r from Reception r
            where r.deletedAt is null
              and (:warehouseId is null or r.warehouseId = :warehouseId)
              and (:status is null or r.status = :status)
              and (
                :q is null
                or lower(r.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(r.externalRef, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            order by r.createdAt desc
            """)
    List<Reception> search(
            @Param("q") String q,
            @Param("warehouseId") UUID warehouseId,
            @Param("status") ReceptionStatus status
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from receptions
            where number ~ '^RCP-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();
}
