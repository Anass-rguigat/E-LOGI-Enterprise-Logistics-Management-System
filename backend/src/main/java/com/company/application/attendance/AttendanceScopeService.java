package com.company.application.attendance;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.authorization.PermissionQueryService;
import com.company.application.authorization.Permissions;
import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.hr.Employee;
import com.company.application.hr.EmployeeService;

@Service
public class AttendanceScopeService {

    private final EmployeeService employeeService;
    private final PermissionQueryService permissionQueryService;

    public AttendanceScopeService(
            EmployeeService employeeService,
            PermissionQueryService permissionQueryService
    ) {
        this.employeeService = employeeService;
        this.permissionQueryService = permissionQueryService;
    }

    @Transactional(readOnly = true)
    public Employee resolveOwnEmployee(UUID userId) {
        return employeeService.findByUserId(userId)
                .orElseThrow(() -> new ApplicationException(
                        ErrorCode.FORBIDDEN,
                        "No employee profile linked to this user"
                ));
    }

    @Transactional(readOnly = true)
    public Optional<Employee> findLinkedEmployee(UUID userId) {
        return employeeService.findByUserId(userId);
    }

    /**
     * Own record: allowed when the actor is that employee (self check-in / read-own flows).
     * Other employees: require ATTENDANCE_READ and warehouse data-scope (or unrestricted admin).
     */
    @Transactional(readOnly = true)
    public boolean canAccessEmployee(UUID actorUserId, UUID employeeId) {
        Employee target = employeeService.get(employeeId);
        Optional<Employee> actorEmployee = employeeService.findByUserId(actorUserId);

        if (actorEmployee.isPresent() && actorEmployee.get().getId().equals(employeeId)) {
            return permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_READ)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_READ_OWN)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_CHECK_IN)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_CHECK_OUT)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_UPDATE)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_CREATE)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ_OWN)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_REQUEST)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ)
                    || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_APPROVE);
        }

        if (!permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_READ)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_CREATE)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_UPDATE)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_DELETE)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_EXPORT)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_APPROVE)
                && !permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_REQUEST)) {
            return false;
        }

        if (isUnrestricted(actorUserId, actorEmployee)) {
            return true;
        }

        return actorEmployee.isPresent()
                && Objects.equals(actorEmployee.get().getWarehouseId(), target.getWarehouseId());
    }

    @Transactional(readOnly = true)
    public void requireAccess(UUID actorUserId, UUID employeeId) {
        if (!canAccessEmployee(actorUserId, employeeId)) {
            throw new ApplicationException(ErrorCode.FORBIDDEN, "Not allowed to access this employee attendance");
        }
    }

    /**
     * When scoped to a warehouse, returns that warehouse id; unrestricted callers get null (no filter).
     */
    @Transactional(readOnly = true)
    public UUID scopeWarehouseId(UUID actorUserId) {
        Optional<Employee> actorEmployee = employeeService.findByUserId(actorUserId);
        if (isUnrestricted(actorUserId, actorEmployee)) {
            return null;
        }
        return actorEmployee.map(Employee::getWarehouseId).orElse(null);
    }

    @Transactional(readOnly = true)
    public boolean isUnrestricted(UUID actorUserId) {
        return isUnrestricted(actorUserId, employeeService.findByUserId(actorUserId));
    }

    /**
     * Unrestricted attendance managers: ATTENDANCE_READ (or manage/create) without a linked employee
     * profile — typical admin accounts. Linked staff are warehouse-scoped.
     */
    private boolean isUnrestricted(UUID actorUserId, Optional<Employee> actorEmployee) {
        if (actorEmployee.isPresent()) {
            return false;
        }
        return permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_READ)
                || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_CREATE)
                || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_UPDATE)
                || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_DELETE)
                || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_EXPORT)
                || permissionQueryService.hasPermission(actorUserId, Permissions.ATTENDANCE_MANAGE_SHIFTS)
                || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_READ)
                || permissionQueryService.hasPermission(actorUserId, Permissions.LEAVE_APPROVE);
    }
}
