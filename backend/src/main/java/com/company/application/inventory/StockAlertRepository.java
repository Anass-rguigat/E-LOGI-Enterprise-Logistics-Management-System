package com.company.application.inventory;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockAlertRepository extends JpaRepository<StockAlert, UUID> {

    Optional<StockAlert> findById(UUID id);

    @Query("""
            select a from StockAlert a
            where (:acknowledged is null or a.acknowledged = :acknowledged)
              and (:warehouseId is null or a.warehouseId = :warehouseId)
              and (:productId is null or a.productId = :productId)
              and (:alertType is null or a.alertType = :alertType)
            order by a.createdAt desc
            """)
    List<StockAlert> search(
            @Param("acknowledged") Boolean acknowledged,
            @Param("warehouseId") UUID warehouseId,
            @Param("productId") UUID productId,
            @Param("alertType") StockAlertType alertType
    );

    Optional<StockAlert> findFirstByAlertTypeAndWarehouseIdAndProductIdAndLotIdAndAcknowledgedFalse(
            StockAlertType alertType, UUID warehouseId, UUID productId, UUID lotId);

    Optional<StockAlert> findFirstByAlertTypeAndWarehouseIdAndProductIdAndAcknowledgedFalse(
            StockAlertType alertType, UUID warehouseId, UUID productId);
}
