package com.company.application.tms;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsLoadingScanRepository extends JpaRepository<TmsLoadingScan, UUID> {

    List<TmsLoadingScan> findByPlanIdOrderByScannedAtDesc(UUID planId);
}
