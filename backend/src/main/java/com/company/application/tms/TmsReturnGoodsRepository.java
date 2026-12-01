package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsReturnGoodsRepository extends JpaRepository<TmsReturnGoods, UUID> {

    Optional<TmsReturnGoods> findByIdAndDeletedAtIsNull(UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_return_goods
            where number ~ '^RTN-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select r from TmsReturnGoods r
            where r.deletedAt is null
              and r.organisationId = :organisationId
              and (:filterTrip = false or r.tripId = :tripId)
              and (:status is null or r.status = :status)
            order by r.reportedAt desc
            """)
    List<TmsReturnGoods> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterTrip") boolean filterTrip,
            @Param("tripId") UUID tripId,
            @Param("status") TmsReturnGoodsStatus status
    );
}
