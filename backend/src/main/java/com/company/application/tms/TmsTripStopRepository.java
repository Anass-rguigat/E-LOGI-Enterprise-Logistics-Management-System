package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsTripStopRepository extends JpaRepository<TmsTripStop, UUID> {

    List<TmsTripStop> findByTripIdOrderBySeqNoAsc(UUID tripId);

    Optional<TmsTripStop> findByTripIdAndSeqNo(UUID tripId, int seqNo);

    void deleteByTripId(UUID tripId);
}
