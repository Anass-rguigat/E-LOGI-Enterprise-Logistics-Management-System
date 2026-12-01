package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsDriverShiftRepository extends JpaRepository<TmsDriverShift, UUID> {

    Optional<TmsDriverShift> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select s from TmsDriverShift s
            where s.deletedAt is null
              and s.driverId = :driverId
              and s.startsAt < :to
              and s.endsAt > :from
            order by s.startsAt asc
            """)
    List<TmsDriverShift> findInWindow(
            @Param("driverId") UUID driverId,
            @Param("from") Instant from,
            @Param("to") Instant to
    );

    List<TmsDriverShift> findByDriverIdAndDeletedAtIsNullOrderByStartsAtDesc(UUID driverId);
}
