package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsMaintenancePartRepository extends JpaRepository<TmsMaintenancePart, UUID> {

    List<TmsMaintenancePart> findByOrderIdAndDeletedAtIsNullOrderByCreatedAtAsc(UUID orderId);

    Optional<TmsMaintenancePart> findByIdAndDeletedAtIsNull(UUID id);
}
