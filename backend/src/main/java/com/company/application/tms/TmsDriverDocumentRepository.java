package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsDriverDocumentRepository extends JpaRepository<TmsDriverDocument, UUID> {

    List<TmsDriverDocument> findByDriverIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID driverId);

    Optional<TmsDriverDocument> findByIdAndDeletedAtIsNull(UUID id);
}
