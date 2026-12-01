package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsLoadingDiscrepancyRepository extends JpaRepository<TmsLoadingDiscrepancy, UUID> {

    Optional<TmsLoadingDiscrepancy> findByIdAndDeletedAtIsNull(UUID id);

    List<TmsLoadingDiscrepancy> findByPlanIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID planId);

    long countByPlanIdAndStatusAndDeletedAtIsNull(UUID planId, TmsLoadingDiscrepancyStatus status);
}
