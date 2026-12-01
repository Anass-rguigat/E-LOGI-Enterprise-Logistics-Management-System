package com.company.application.logistics;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LogisticsTeamMemberRepository extends JpaRepository<LogisticsTeamMember, UUID> {

    List<LogisticsTeamMember> findByTeamIdOrderByCreatedAtAsc(UUID teamId);

    Optional<LogisticsTeamMember> findByTeamIdAndEmployeeId(UUID teamId, UUID employeeId);

    boolean existsByTeamIdAndEmployeeId(UUID teamId, UUID employeeId);

    void deleteByTeamIdAndEmployeeId(UUID teamId, UUID employeeId);

    long countByTeamId(UUID teamId);
}
