package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TmsVehicleRepository extends JpaRepository<TmsVehicle, UUID> {

    Optional<TmsVehicle> findByIdAndDeletedAtIsNull(UUID id);

    Optional<TmsVehicle> findByGpsDeviceIdAndDeletedAtIsNullAndGpsProviderNot(
            String gpsDeviceId, TmsGpsProvider gpsProvider
    );

    List<TmsVehicle> findByOrganisationIdAndDeletedAtIsNullAndGpsProviderNot(
            UUID organisationId, TmsGpsProvider gpsProvider
    );

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String code);

    boolean existsByOrganisationIdAndPlateNumberIgnoreCaseAndDeletedAtIsNull(UUID organisationId, String plateNumber);

    boolean existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
            UUID organisationId, String code, UUID id);

    boolean existsByOrganisationIdAndPlateNumberIgnoreCaseAndDeletedAtIsNullAndIdNot(
            UUID organisationId, String plateNumber, UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(code from 5) as integer)), 0)
            from tms_vehicles
            where organisation_id = :organisationId
              and code ~ '^VEH-[0-9]+$'
              and deleted_at is null
            """, nativeQuery = true)
    long findMaxVehSequence(@Param("organisationId") UUID organisationId);

    @Query("""
            select v from TmsVehicle v
            where v.deletedAt is null
              and v.organisationId = :organisationId
              and (:activeOnly = false or v.active = true)
              and (:modeId is null or v.modeId = :modeId)
              and (
                :q is null
                or lower(v.code) like lower(concat('%', cast(:q as string), '%'))
                or lower(v.plateNumber) like lower(concat('%', cast(:q as string), '%'))
                or lower(v.name) like lower(concat('%', cast(:q as string), '%'))
                or lower(v.make) like lower(concat('%', cast(:q as string), '%'))
                or lower(v.model) like lower(concat('%', cast(:q as string), '%'))
                or lower(v.vin) like lower(concat('%', cast(:q as string), '%'))
              )
            order by v.code asc
            """)
    List<TmsVehicle> search(
            @Param("organisationId") UUID organisationId,
            @Param("activeOnly") boolean activeOnly,
            @Param("modeId") UUID modeId,
            @Param("q") String q
    );
}
