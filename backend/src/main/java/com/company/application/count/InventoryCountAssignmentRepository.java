package com.company.application.count;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryCountAssignmentRepository extends JpaRepository<InventoryCountAssignment, UUID> {

    List<InventoryCountAssignment> findByCountIdOrderByAssignedAtAsc(UUID countId);

    Optional<InventoryCountAssignment> findByIdAndCountId(UUID id, UUID countId);
}
