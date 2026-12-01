package com.company.application.inventory;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockBalanceRepository extends JpaRepository<StockBalance, UUID> {

    Optional<StockBalance> findById(UUID id);

    @Query("""
            select b from StockBalance b
            where b.warehouseId = :warehouseId
              and b.locationId = :locationId
              and b.productId = :productId
              and (
                (:lotId is null and b.lotId is null)
                or b.lotId = :lotId
              )
            """)
    Optional<StockBalance> findGrain(
            @Param("warehouseId") UUID warehouseId,
            @Param("locationId") UUID locationId,
            @Param("productId") UUID productId,
            @Param("lotId") UUID lotId
    );

    List<StockBalance> findByLocationId(UUID locationId);

    List<StockBalance> findByWarehouseIdAndProductId(UUID warehouseId, UUID productId);

    @Query(value = """
            select loc.id
            from warehouse_locations loc
            join warehouse_shelves sh on sh.id = loc.shelf_id and sh.deleted_at is null
            join warehouse_racks rk on rk.id = sh.rack_id and rk.deleted_at is null
            where loc.warehouse_id = :warehouseId
              and loc.deleted_at is null
              and rk.zone_id = :zoneId
            """, nativeQuery = true)
    List<UUID> findLocationIdsByWarehouseAndZone(
            @Param("warehouseId") UUID warehouseId,
            @Param("zoneId") UUID zoneId
    );

    @Query("""
            select b from StockBalance b
            where (:warehouseId is null or b.warehouseId = :warehouseId)
              and (:locationId is null or b.locationId = :locationId)
              and (:productId is null or b.productId = :productId)
              and (:lotId is null or b.lotId = :lotId)
              and b.qtyOnHand > 0
            order by b.updatedAt desc
            """)
    List<StockBalance> search(
            @Param("warehouseId") UUID warehouseId,
            @Param("locationId") UUID locationId,
            @Param("productId") UUID productId,
            @Param("lotId") UUID lotId
    );

    @Query("""
            select coalesce(sum(b.qtyOnHand), 0) from StockBalance b
            where b.warehouseId = :warehouseId and b.productId = :productId
            """)
    BigDecimal sumOnHandByWarehouseAndProduct(
            @Param("warehouseId") UUID warehouseId,
            @Param("productId") UUID productId
    );

    @Query("""
            select coalesce(sum(b.qtyOnHand), 0) from StockBalance b
            where b.productId = :productId
            """)
    BigDecimal sumOnHandByProduct(@Param("productId") UUID productId);

    @Query(value = """
            select b.*
            from stock_balances b
            left join stock_lots l on l.id = b.lot_id
            where b.warehouse_id = :warehouseId
              and b.product_id = :productId
              and (b.qty_on_hand - b.qty_reserved - b.qty_blocked) > 0
            order by
              case when :strategy = 'FEFO' then l.expires_on end asc nulls last,
              case when :strategy = 'FEFO' then b.created_at end asc,
              b.created_at asc
            """, nativeQuery = true)
    List<StockBalance> findAllocatable(
            @Param("warehouseId") UUID warehouseId,
            @Param("productId") UUID productId,
            @Param("strategy") String strategy
    );
}
