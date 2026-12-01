package com.company.application.tms;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TmsPublicTrackingTokenRepository extends JpaRepository<TmsPublicTrackingToken, UUID> {

    Optional<TmsPublicTrackingToken> findByTokenHashAndRevokedAtIsNull(String tokenHash);

    List<TmsPublicTrackingToken> findByShipmentIdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID shipmentId);
}
