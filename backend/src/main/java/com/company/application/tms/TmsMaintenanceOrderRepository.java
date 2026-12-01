package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsMaintenanceOrderRepository extends JpaRepository<TmsMaintenanceOrder, UUID> {

    Optional<TmsMaintenanceOrder> findByIdAndDeletedAtIsNull(UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(number from 5) as integer)), 0)
            from tms_maintenance_orders
            where number ~ '^MNT-[0-9]+$'
            """, nativeQuery = true)
    long findMaxNumberSequence();

    @Query("""
            select o from TmsMaintenanceOrder o
            where o.deletedAt is null
              and o.organisationId = :organisationId
              and (:filterVehicle = false or o.vehicleId = :vehicleId)
              and (:status is null or o.status = :status)
              and (
                :q is null
                or lower(o.number) like lower(concat('%', cast(:q as string), '%'))
                or lower(o.title) like lower(concat('%', cast(:q as string), '%'))
              )
            order by o.requestedAt desc
            """)
    List<TmsMaintenanceOrder> search(
            @Param("organisationId") UUID organisationId,
            @Param("filterVehicle") boolean filterVehicle,
            @Param("vehicleId") UUID vehicleId,
            @Param("status") TmsMaintOrderStatus status,
            @Param("q") String q
    );

    long countByVehicleIdAndStatusInAndDeletedAtIsNull(
            UUID vehicleId,
            List<TmsMaintOrderStatus> statuses
    );
}
