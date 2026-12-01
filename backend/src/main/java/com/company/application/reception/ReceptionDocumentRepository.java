package com.company.application.reception;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ReceptionDocumentRepository extends JpaRepository<ReceptionDocument, UUID> {

    List<ReceptionDocument> findByReceptionIdOrderByCreatedAtAsc(UUID receptionId);

    Optional<ReceptionDocument> findByIdAndReceptionId(UUID id, UUID receptionId);
}
