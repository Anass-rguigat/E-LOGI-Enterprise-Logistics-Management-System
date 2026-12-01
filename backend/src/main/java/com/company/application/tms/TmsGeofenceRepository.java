package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsGeofenceRepository extends JpaRepository<TmsGeofence, UUID> {

    Optional<TmsGeofence> findByIdAndDeletedAtIsNull(UUID id);

    List<TmsGeofence> findByOrganisationIdAndDeletedAtIsNullAndActiveTrue(UUID organisationId);

    List<TmsGeofence> findByOrganisationIdAndDeletedAtIsNullOrderByNameAsc(UUID organisationId);
}
