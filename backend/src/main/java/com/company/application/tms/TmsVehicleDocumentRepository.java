package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsVehicleDocumentRepository extends JpaRepository<TmsVehicleDocument, UUID> {

    List<TmsVehicleDocument> findByVehicleIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID vehicleId);

    Optional<TmsVehicleDocument> findByIdAndDeletedAtIsNull(UUID id);
}
