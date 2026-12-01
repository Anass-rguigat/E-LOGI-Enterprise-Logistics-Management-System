package com.company.application.inventory;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockMovementRepository extends JpaRepository<StockMovement, UUID> {

    @Query("""
            select m from StockMovement m
            where (:warehouseId is null or m.warehouseId = :warehouseId)
              and (:productId is null or m.productId = :productId)
              and (:lotId is null or m.lotId = :lotId)
              and (:serialId is null or m.serialId = :serialId)
              and (:fromLocationId is null or m.fromLocationId = :fromLocationId)
              and (:toLocationId is null or m.toLocationId = :toLocationId)
              and (:documentType is null or m.documentType = :documentType)
              and (:documentId is null or m.documentId = :documentId)
              and (:employeeId is null or m.createdByEmployeeId = :employeeId)
              and (:movementType is null or m.movementType = :movementType)
              and m.createdAt >= :fromTs
              and m.createdAt < :toTs
              and (
                :q is null
                or lower(m.reason) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(m.reference, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            order by m.createdAt desc
            """)
    List<StockMovement> search(
            @Param("warehouseId") UUID warehouseId,
            @Param("productId") UUID productId,
            @Param("lotId") UUID lotId,
            @Param("serialId") UUID serialId,
            @Param("fromLocationId") UUID fromLocationId,
            @Param("toLocationId") UUID toLocationId,
            @Param("documentType") String documentType,
            @Param("documentId") UUID documentId,
            @Param("employeeId") UUID employeeId,
            @Param("movementType") StockMovementType movementType,
            @Param("fromTs") Instant fromTs,
            @Param("toTs") Instant toTs,
            @Param("q") String q,
            Pageable pageable
    );

    List<StockMovement> findByDocumentTypeAndDocumentIdOrderByCreatedAtDesc(
            String documentType, UUID documentId);
}
