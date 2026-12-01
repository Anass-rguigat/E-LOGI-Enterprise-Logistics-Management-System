package com.company.application.reception;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ExpectedArrivalLineRepository extends JpaRepository<ExpectedArrivalLine, UUID> {

    List<ExpectedArrivalLine> findByExpectedArrivalIdOrderByCreatedAtAsc(UUID expectedArrivalId);

    Optional<ExpectedArrivalLine> findById(UUID id);

    void deleteByExpectedArrivalId(UUID expectedArrivalId);
}
