package com.company.application.location;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageShelfRepository extends JpaRepository<StorageShelf, UUID> {

    Optional<StorageShelf> findByIdAndDeletedAtIsNull(UUID id);

    List<StorageShelf> findByRackIdAndDeletedAtIsNullOrderByLevelNoAscCodeAsc(UUID rackId);

    boolean existsByRackIdAndCodeIgnoreCaseAndDeletedAtIsNull(UUID rackId, String code);

    boolean existsByRackIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(UUID rackId, String code, UUID id);

    long countByRackIdAndDeletedAtIsNull(UUID rackId);
}
