package com.company.application.reception;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ReceptionDiscrepancyRepository extends JpaRepository<ReceptionDiscrepancy, UUID> {

    List<ReceptionDiscrepancy> findByReceptionIdOrderByCreatedAtAsc(UUID receptionId);

    void deleteByReceptionId(UUID receptionId);
}
