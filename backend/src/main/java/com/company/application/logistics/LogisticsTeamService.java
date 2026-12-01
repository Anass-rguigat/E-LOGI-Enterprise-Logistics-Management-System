package com.company.application.logistics;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseService;

@Service
public class LogisticsTeamService {

    private final LogisticsTeamRepository teamRepository;
    private final LogisticsTeamMemberRepository memberRepository;
    private final WarehouseService warehouseService;
    private final EmployeeRepository employeeRepository;

    public LogisticsTeamService(
            LogisticsTeamRepository teamRepository,
            LogisticsTeamMemberRepository memberRepository,
            WarehouseService warehouseService,
            EmployeeRepository employeeRepository
    ) {
        this.teamRepository = teamRepository;
        this.memberRepository = memberRepository;
        this.warehouseService = warehouseService;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<LogisticsTeam> search(UUID organisationId, UUID warehouseId, boolean activeOnly, String q) {
        return teamRepository.search(organisationId, warehouseId, activeOnly, normalizeQ(q));
    }

    @Transactional(readOnly = true)
    public LogisticsTeam get(UUID id) {
        return teamRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Logistics team not found"));
    }

    @Transactional(readOnly = true)
    public List<LogisticsTeamMember> listMembers(UUID teamId) {
        get(teamId);
        return memberRepository.findByTeamIdOrderByCreatedAtAsc(teamId);
    }

    @Transactional
    public LogisticsTeam create(
            UUID organisationId,
            UUID warehouseId,
            String code,
            String name,
            boolean active,
            String notes
    ) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
        String n = requireName(name);
        if (warehouseId != null) {
            Warehouse wh = warehouseService.requireActive(warehouseId);
            if (!organisationId.equals(wh.getOrganisationId())) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Warehouse does not belong to organisation");
            }
        }
        String c = (code == null || code.isBlank()) ? nextCode() : requireCode(code);
        if (teamRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNull(organisationId, c)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Team code already exists");
        }
        LogisticsTeam team = new LogisticsTeam();
        team.setOrganisationId(organisationId);
        team.setWarehouseId(warehouseId);
        team.setCode(c);
        team.setName(n);
        team.setActive(active);
        team.setNotes(blankToEmpty(notes));
        return teamRepository.save(team);
    }

    private String nextCode() {
        long next = teamRepository.findMaxNumberSequence() + 1;
        return "LTM-" + String.format(Locale.ROOT, "%05d", next);
    }

    @Transactional
    public LogisticsTeam update(UUID id, UUID warehouseId, String code, String name, Boolean active, String notes) {
        LogisticsTeam team = get(id);
        if (code != null) {
            String c = requireCode(code);
            if (teamRepository.existsByOrganisationIdAndCodeIgnoreCaseAndDeletedAtIsNullAndIdNot(
                    team.getOrganisationId(), c, team.getId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Team code already exists");
            }
            team.setCode(c);
        }
        if (name != null) {
            team.setName(requireName(name));
        }
        if (warehouseId != null) {
            Warehouse wh = warehouseService.get(warehouseId);
            if (!team.getOrganisationId().equals(wh.getOrganisationId())) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Warehouse does not belong to organisation");
            }
            team.setWarehouseId(warehouseId);
        }
        if (active != null) {
            team.setActive(active);
        }
        if (notes != null) {
            team.setNotes(blankToEmpty(notes));
        }
        return teamRepository.save(team);
    }

    @Transactional
    public void softDelete(UUID id) {
        LogisticsTeam team = get(id);
        team.setActive(false);
        team.setDeletedAt(Instant.now());
        teamRepository.save(team);
    }

    @Transactional
    public LogisticsTeamMember addMember(UUID teamId, UUID employeeId) {
        LogisticsTeam team = get(teamId);
        if (!team.isActive()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Team is inactive");
        }
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee must be active");
        }
        if (memberRepository.existsByTeamIdAndEmployeeId(teamId, employeeId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee already on team");
        }
        LogisticsTeamMember member = new LogisticsTeamMember();
        member.setTeamId(teamId);
        member.setEmployeeId(employeeId);
        return memberRepository.save(member);
    }

    @Transactional
    public void removeMember(UUID teamId, UUID employeeId) {
        get(teamId);
        if (!memberRepository.existsByTeamIdAndEmployeeId(teamId, employeeId)) {
            throw new ResourceNotFoundException("Team member not found");
        }
        memberRepository.deleteByTeamIdAndEmployeeId(teamId, employeeId);
    }

    /**
     * Round-robin pick across active team members. Updates {@code lastAssignedMemberId}.
     */
    @Transactional
    public UUID pickNextAssignee(UUID teamId) {
        LogisticsTeam team = get(teamId);
        if (!team.isActive()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Team is inactive");
        }
        List<LogisticsTeamMember> members = memberRepository.findByTeamIdOrderByCreatedAtAsc(teamId);
        if (members.isEmpty()) {
            return null;
        }
        int start = 0;
        UUID last = team.getLastAssignedMemberId();
        if (last != null) {
            for (int i = 0; i < members.size(); i++) {
                if (last.equals(members.get(i).getEmployeeId())) {
                    start = (i + 1) % members.size();
                    break;
                }
            }
        }
        UUID next = members.get(start).getEmployeeId();
        team.setLastAssignedMemberId(next);
        teamRepository.save(team);
        return next;
    }

    private static String requireCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "code is required");
        }
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "name is required");
        }
        return name.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}
