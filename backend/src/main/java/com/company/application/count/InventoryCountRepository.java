package com.company.application.count;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InventoryCountRepository extends JpaRepository<InventoryCount, UUID> {

    Optional<InventoryCount> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select c from InventoryCount c
            where c.deletedAt is null
              and (:warehouseId is null or c.warehouseId = :warehouseId)
              and (:status is null or c.status = :status)
              and (:countScope is null or c.countScope = :countScope)
              and (
                :q is null
                or lower(c.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(c.notes) like lower(concat('%', cast(:q as string), '%'))
              )
            order by c.createdAt desc
            """)
    List<InventoryCount> search(
            @Param("q") String q,
            @Param("warehouseId") UUID warehouseId,
            @Param("status") InventoryCountStatus status,
            @Param("countScope") InventoryCountScope countScope
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from inventory_counts
            where number ~ '^CNT-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();
}
