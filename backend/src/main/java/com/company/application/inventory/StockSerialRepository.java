package com.company.application.inventory;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockSerialRepository extends JpaRepository<StockSerial, UUID> {

    Optional<StockSerial> findByIdAndDeletedAtIsNull(UUID id);

    Optional<StockSerial> findByProductIdAndSerialCodeIgnoreCaseAndDeletedAtIsNull(UUID productId, String serialCode);

    boolean existsByProductIdAndSerialCodeIgnoreCaseAndDeletedAtIsNull(UUID productId, String serialCode);

    @Query("""
            select s from StockSerial s
            where s.deletedAt is null
              and (:productId is null or s.productId = :productId)
              and (:status is null or s.status = :status)
              and (:locationId is null or s.locationId = :locationId)
              and (
                :q is null
                or lower(s.serialCode) like lower(concat('%', cast(:q as string), '%'))
              )
            order by s.createdAt desc
            """)
    List<StockSerial> search(
            @Param("q") String q,
            @Param("productId") UUID productId,
            @Param("status") StockSerialStatus status,
            @Param("locationId") UUID locationId
    );
}
