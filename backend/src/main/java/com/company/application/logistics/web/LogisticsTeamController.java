package com.company.application.logistics.web;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.logistics.LogisticsTeam;
import com.company.application.logistics.LogisticsTeamMember;
import com.company.application.logistics.LogisticsTeamService;
import com.company.application.logistics.web.LogisticsDtos.AddMemberRequest;
import com.company.application.logistics.web.LogisticsDtos.CreateTeamRequest;
import com.company.application.logistics.web.LogisticsDtos.MemberResponse;
import com.company.application.logistics.web.LogisticsDtos.TeamResponse;
import com.company.application.logistics.web.LogisticsDtos.UpdateTeamRequest;

@RestController
@RequestMapping("/api/v1/logistics/teams")
public class LogisticsTeamController {

    private final LogisticsTeamService teamService;

    public LogisticsTeamController(LogisticsTeamService teamService) {
        this.teamService = teamService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public List<TeamResponse> list(
            @RequestParam(required = false) UUID organisationId,
            @RequestParam(required = false) UUID warehouseId,
            @RequestParam(required = false, defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) String q
    ) {
        return teamService.search(organisationId, warehouseId, activeOnly, q).stream()
                .map(t -> TeamResponse.from(t, teamService.listMembers(t.getId())))
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_READ + "')")
    @Transactional(readOnly = true)
    public TeamResponse get(@PathVariable UUID id) {
        LogisticsTeam team = teamService.get(id);
        return TeamResponse.from(team, teamService.listMembers(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_TEAM_MANAGE + "')")
    public TeamResponse create(@Valid @RequestBody CreateTeamRequest request) {
        LogisticsTeam created = teamService.create(
                request.organisationId(),
                request.warehouseId(),
                request.code(),
                request.name(),
                request.active() == null || request.active(),
                request.notes()
        );
        return TeamResponse.from(created, List.of());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_TEAM_MANAGE + "')")
    public TeamResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateTeamRequest request) {
        LogisticsTeam updated = teamService.update(
                id,
                request.warehouseId(),
                request.code(),
                request.name(),
                request.active(),
                request.notes()
        );
        return TeamResponse.from(updated, teamService.listMembers(id));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_TEAM_MANAGE + "')")
    public void delete(@PathVariable UUID id) {
        teamService.softDelete(id);
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_TEAM_MANAGE + "')")
    public MemberResponse addMember(
            @PathVariable UUID id,
            @Valid @RequestBody AddMemberRequest request
    ) {
        LogisticsTeamMember member = teamService.addMember(id, request.employeeId());
        return MemberResponse.from(member);
    }

    @DeleteMapping("/{id}/members/{employeeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOGISTICS_TEAM_MANAGE + "')")
    public void removeMember(@PathVariable UUID id, @PathVariable UUID employeeId) {
        teamService.removeMember(id, employeeId);
    }
}
