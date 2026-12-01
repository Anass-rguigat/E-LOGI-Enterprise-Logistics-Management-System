package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsGeofenceEventRepository extends JpaRepository<TmsGeofenceEvent, UUID> {

    List<TmsGeofenceEvent> findByOrganisationIdOrderByOccurredAtDesc(UUID organisationId);

    Optional<TmsGeofenceEvent> findFirstByGeofenceIdAndVehicleIdOrderByOccurredAtDesc(
            UUID geofenceId, UUID vehicleId
    );
}
