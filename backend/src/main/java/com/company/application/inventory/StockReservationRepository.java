package com.company.application.inventory;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StockReservationRepository extends JpaRepository<StockReservation, UUID> {

    Optional<StockReservation> findById(UUID id);

    List<StockReservation> findByWarehouseIdAndProductIdAndStatus(
            UUID warehouseId, UUID productId, StockReservationStatus status);
}
