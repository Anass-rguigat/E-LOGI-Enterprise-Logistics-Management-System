package com.company.application.tms;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsUnloadConfirmationRepository extends JpaRepository<TmsUnloadConfirmation, UUID> {

    List<TmsUnloadConfirmation> findByTripIdOrderByConfirmedAtDesc(UUID tripId);
}
