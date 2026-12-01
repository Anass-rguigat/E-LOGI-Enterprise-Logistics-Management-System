package com.company.application.inventory;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockLotRepository extends JpaRepository<StockLot, UUID> {

    Optional<StockLot> findByIdAndDeletedAtIsNull(UUID id);

    Optional<StockLot> findByProductIdAndLotCodeIgnoreCaseAndDeletedAtIsNull(UUID productId, String lotCode);

    List<StockLot> findByProductIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID productId);

    @Query("""
            select l from StockLot l
            where l.deletedAt is null
              and (:productId is null or l.productId = :productId)
              and (:status is null or l.status = :status)
              and (
                :q is null
                or lower(l.lotCode) like lower(concat('%', cast(:q as string), '%'))
              )
            order by l.createdAt desc
            """)
    List<StockLot> search(
            @Param("q") String q,
            @Param("productId") UUID productId,
            @Param("status") StockLotStatus status
    );

    @Query("""
            select l from StockLot l
            where l.deletedAt is null
              and l.status = com.company.application.inventory.StockLotStatus.ACTIVE
              and l.expiresOn is not null
              and l.expiresOn <= :before
            """)
    List<StockLot> findExpiringBefore(@Param("before") LocalDate before);
}
