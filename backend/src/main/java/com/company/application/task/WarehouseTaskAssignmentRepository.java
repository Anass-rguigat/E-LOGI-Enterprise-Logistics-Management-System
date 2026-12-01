package com.company.application.task;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface WarehouseTaskAssignmentRepository extends JpaRepository<WarehouseTaskAssignment, UUID> {

    List<WarehouseTaskAssignment> findByTaskIdOrderByAssignedAtDesc(UUID taskId);

    Optional<WarehouseTaskAssignment> findFirstByTaskIdAndUnassignedAtIsNullOrderByAssignedAtDesc(UUID taskId);
}
