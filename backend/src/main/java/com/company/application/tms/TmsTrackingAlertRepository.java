package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsTrackingAlertRepository extends JpaRepository<TmsTrackingAlert, UUID> {

    Optional<TmsTrackingAlert> findById(UUID id);

    List<TmsTrackingAlert> findByOrganisationIdOrderByCreatedAtDesc(UUID organisationId);

    List<TmsTrackingAlert> findByOrganisationIdAndAcknowledgedFalseOrderByCreatedAtDesc(UUID organisationId);

    boolean existsByTripIdAndAlertTypeAndAcknowledgedFalse(UUID tripId, TmsTrackingAlertType alertType);
}
