package com.company.application.product;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, UUID> {

    Optional<Product> findByIdAndDeletedAtIsNull(UUID id);

    boolean existsBySkuIgnoreCaseAndDeletedAtIsNull(String sku);

    boolean existsBySkuIgnoreCaseAndIdNotAndDeletedAtIsNull(String sku, UUID id);

    boolean existsByBarcodeIgnoreCaseAndDeletedAtIsNull(String barcode);

    boolean existsByBarcodeIgnoreCaseAndIdNotAndDeletedAtIsNull(String barcode, UUID id);

    @Query("""
            select p from Product p
            where p.deletedAt is null
              and (
                lower(p.sku) = lower(:code)
                or lower(coalesce(p.barcode, '')) = lower(:code)
                or lower(coalesce(p.qrPayload, '')) = lower(:code)
                or lower(coalesce(p.internalRef, '')) = lower(:code)
              )
            """)
    Optional<Product> findByScanCode(@Param("code") String code);

    long countByCategoryIdAndDeletedAtIsNull(UUID categoryId);

    long countByUnitOfMeasureIdAndDeletedAtIsNull(UUID unitOfMeasureId);

    @Query(value = """
            select coalesce(max(cast(substring(sku from 5) as integer)), 0)
            from products
            where sku ~ '^PRD-[0-9]+$'
            """, nativeQuery = true)
    long findMaxSkuSequence();

    @Query(value = """
            select coalesce(max(cast(substring(barcode from 4) as integer)), 0)
            from products
            where barcode ~ '^BC-[0-9]+$'
            """, nativeQuery = true)
    long findMaxBarcodeSequence();

    @Query("""
            select p from Product p
            where p.deletedAt is null
              and (:status is null or p.status = :status)
              and (:categoryId is null or p.categoryId = :categoryId)
              and (:unitOfMeasureId is null or p.unitOfMeasureId = :unitOfMeasureId)
              and (
                :q is null or :q = ''
                or lower(p.sku) like lower(concat('%', cast(:q as string), '%'))
                or lower(p.name) like lower(concat('%', cast(:q as string), '%'))
                or lower(coalesce(p.barcode, '')) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Product> search(
            @Param("q") String q,
            @Param("status") ProductStatus status,
            @Param("categoryId") UUID categoryId,
            @Param("unitOfMeasureId") UUID unitOfMeasureId,
            Pageable pageable
    );
}
