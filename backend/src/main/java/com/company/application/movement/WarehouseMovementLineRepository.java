package com.company.application.movement;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WarehouseMovementLineRepository extends JpaRepository<WarehouseMovementLine, UUID> {

    List<WarehouseMovementLine> findByMovementIdOrderByLineNoAsc(UUID movementId);

    Optional<WarehouseMovementLine> findByIdAndMovementId(UUID id, UUID movementId);

    @Query("select coalesce(max(l.lineNo), 0) from WarehouseMovementLine l where l.movementId = :movementId")
    int findMaxLineNo(@Param("movementId") UUID movementId);
}
