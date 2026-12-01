package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsLoadingPlanLineRepository extends JpaRepository<TmsLoadingPlanLine, UUID> {

    Optional<TmsLoadingPlanLine> findByIdAndDeletedAtIsNull(UUID id);

    List<TmsLoadingPlanLine> findByPlanIdAndDeletedAtIsNullOrderByLoadSequenceAsc(UUID planId);

    Optional<TmsLoadingPlanLine> findByPlanIdAndShipmentIdAndDeletedAtIsNull(UUID planId, UUID shipmentId);

    List<TmsLoadingPlanLine> findByPlanIdAndBarcodeIgnoreCaseAndDeletedAtIsNull(UUID planId, String barcode);

    List<TmsLoadingPlanLine> findByPlanIdAndShipmentNumberIgnoreCaseAndDeletedAtIsNull(UUID planId, String shipmentNumber);

    @Query("""
            select distinct l.shipmentId from TmsLoadingPlanLine l
            where l.deletedAt is null
              and l.organisationId = :organisationId
              and (
                lower(l.barcode) = lower(:q)
                or lower(l.barcode) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    List<UUID> findShipmentIdsByBarcodeQuery(
            @Param("organisationId") UUID organisationId,
            @Param("q") String q
    );
}
