package com.company.application.count;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryCountLineRepository extends JpaRepository<InventoryCountLine, UUID> {

    List<InventoryCountLine> findByCountIdOrderByLineNoAsc(UUID countId);

    Optional<InventoryCountLine> findByIdAndCountId(UUID id, UUID countId);

    void deleteByCountId(UUID countId);

    long countByCountId(UUID countId);
}
