package com.company.application.reception;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReceptionLineRepository extends JpaRepository<ReceptionLine, UUID> {

    List<ReceptionLine> findByReceptionIdOrderByLineNoAsc(UUID receptionId);

    Optional<ReceptionLine> findByIdAndReceptionId(UUID id, UUID receptionId);

    void deleteByReceptionId(UUID receptionId);

    @Query("select coalesce(max(l.lineNo), 0) from ReceptionLine l where l.receptionId = :receptionId")
    int findMaxLineNo(@Param("receptionId") UUID receptionId);
}
