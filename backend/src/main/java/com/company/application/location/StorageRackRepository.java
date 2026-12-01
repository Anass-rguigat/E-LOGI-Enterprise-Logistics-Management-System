package com.company.application.location;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageRackRepository extends JpaRepository<StorageRack, UUID> {

    Optional<StorageRack> findByIdAndDeletedAtIsNull(UUID id);

    List<StorageRack> findByAisleIdAndDeletedAtIsNullOrderByCodeAsc(UUID aisleId);

    List<StorageRack> findByAreaIdAndDeletedAtIsNullOrderByCodeAsc(UUID areaId);

    List<StorageRack> findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(UUID zoneId);

    boolean existsByAisleIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID aisleId, String code);

    boolean existsByAisleIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(UUID aisleId, String code, UUID id);

    long countByAisleIdAndDeletedAtIsNull(UUID aisleId);

    long countByAreaIdAndDeletedAtIsNull(UUID areaId);

    long countByZoneIdAndDeletedAtIsNull(UUID zoneId);
}
