package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsTripShipmentRepository extends JpaRepository<TmsTripShipment, UUID> {

    List<TmsTripShipment> findByTripId(UUID tripId);

    Optional<TmsTripShipment> findByShipmentId(UUID shipmentId);

    boolean existsByShipmentId(UUID shipmentId);

    void deleteByTripIdAndShipmentId(UUID tripId, UUID shipmentId);
}
