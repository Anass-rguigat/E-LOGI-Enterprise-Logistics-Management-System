package com.company.application.logistics;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LogisticsRequestLineRepository extends JpaRepository<LogisticsRequestLine, UUID> {

    List<LogisticsRequestLine> findByRequestIdOrderByLineNoAsc(UUID requestId);

    Optional<LogisticsRequestLine> findByIdAndRequestId(UUID id, UUID requestId);

    void deleteByIdAndRequestId(UUID id, UUID requestId);

    @Query("select coalesce(max(l.lineNo), 0) from LogisticsRequestLine l where l.requestId = :requestId")
    int findMaxLineNo(@Param("requestId") UUID requestId);
}
