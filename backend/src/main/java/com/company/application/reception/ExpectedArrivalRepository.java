package com.company.application.reception;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExpectedArrivalRepository extends JpaRepository<ExpectedArrival, UUID> {

    Optional<ExpectedArrival> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select e from ExpectedArrival e
            where e.deletedAt is null
              and (:warehouseId is null or e.warehouseId = :warehouseId)
              and (:status is null or e.status = :status)
              and (
                :q is null
                or lower(e.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(e.externalRef, '')) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(e.carrierRef, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            order by e.createdAt desc
            """)
    List<ExpectedArrival> search(
            @Param("q") String q,
            @Param("warehouseId") UUID warehouseId,
            @Param("status") ExpectedArrivalStatus status
    );

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from expected_arrivals
            where number ~ '^EA-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();
}
