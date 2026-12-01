package com.company.application.task;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.warehouse.WarehouseService;

@Service
public class WarehouseTaskDashboardService {

    private final WarehouseTaskRepository taskRepository;
    private final WarehouseService warehouseService;

    public WarehouseTaskDashboardService(
            WarehouseTaskRepository taskRepository,
            WarehouseService warehouseService
    ) {
        this.taskRepository = taskRepository;
        this.warehouseService = warehouseService;
    }

    @Transactional(readOnly = true)
    public WorkloadSnapshot workload(UUID warehouseId) {
        warehouseService.get(warehouseId);
        Instant now = Instant.now();
        Instant dueSoonUntil = now.plus(24, ChronoUnit.HOURS);

        long open = taskRepository.countByWarehouseIdAndStatusAndDeletedAtIsNull(
                warehouseId, WarehouseTaskStatus.OPEN);
        long assigned = taskRepository.countByWarehouseIdAndStatusAndDeletedAtIsNull(
                warehouseId, WarehouseTaskStatus.ASSIGNED);
        long inProgress = taskRepository.countByWarehouseIdAndStatusAndDeletedAtIsNull(
                warehouseId, WarehouseTaskStatus.IN_PROGRESS);
        long overdue = taskRepository.countOverdue(warehouseId, now);
        long dueSoon = taskRepository.countDueSoon(warehouseId, now, dueSoonUntil);

        List<EmployeeLoad> loads = new ArrayList<>();
        for (Object[] row : taskRepository.countOpenLoadByAssignee(warehouseId)) {
            UUID employeeId = (UUID) row[0];
            long count = ((Number) row[1]).longValue();
            loads.add(new EmployeeLoad(employeeId, count));
        }
        return new WorkloadSnapshot(warehouseId, open, assigned, inProgress, overdue, dueSoon, loads);
    }

    @Transactional(readOnly = true)
    public ProductivitySnapshot productivity(UUID warehouseId, Instant from, Instant to) {
        warehouseService.get(warehouseId);
        Instant now = Instant.now();
        Instant fromTs = from == null ? now.minus(7, ChronoUnit.DAYS) : from;
        Instant toTs = to == null ? now : to;
        if (!fromTs.isBefore(toTs)) {
            throw new com.company.application.common.exception.ApplicationException(
                    com.company.application.common.exception.ErrorCode.VALIDATION_FAILED,
                    "from must be before to");
        }

        Instant startOfToday = now.truncatedTo(ChronoUnit.DAYS);
        long completedToday = taskRepository.countCompletedBetween(warehouseId, startOfToday, now);
        long completedInRange = taskRepository.countCompletedBetween(warehouseId, fromTs, toTs);
        long terminalInRange = taskRepository.countTerminalBetween(warehouseId, fromTs, toTs);
        long completedLate = taskRepository.countCompletedLate(warehouseId, fromTs, toTs);
        Double avgSeconds = taskRepository.avgCompletionSeconds(warehouseId, fromTs, toTs);
        Double avgMinutes = avgSeconds == null ? null : avgSeconds / 60.0;

        double completionRate = terminalInRange == 0
                ? 0.0
                : (double) completedInRange / (double) terminalInRange;
        double overdueRatio = completedInRange == 0
                ? 0.0
                : (double) completedLate / (double) completedInRange;

        List<TypeCount> byType = new ArrayList<>();
        for (Object[] row : taskRepository.countCompletedByType(warehouseId, fromTs, toTs)) {
            byType.add(new TypeCount(String.valueOf(row[0]), ((Number) row[1]).longValue()));
        }

        return new ProductivitySnapshot(
                warehouseId,
                fromTs,
                toTs,
                completedToday,
                completedInRange,
                avgMinutes,
                completionRate,
                overdueRatio,
                byType
        );
    }

    public record EmployeeLoad(UUID employeeId, long openTaskCount) {
    }

    public record WorkloadSnapshot(
            UUID warehouseId,
            long openCount,
            long assignedCount,
            long inProgressCount,
            long overdueCount,
            long dueSoonCount,
            List<EmployeeLoad> employeeLoads
    ) {
    }

    public record TypeCount(String taskType, long completedCount) {
    }

    public record ProductivitySnapshot(
            UUID warehouseId,
            Instant from,
            Instant to,
            long completedToday,
            long completedInRange,
            Double avgCompletionMinutes,
            double completionRate,
            double overdueCompletionRatio,
            List<TypeCount> completedByType
    ) {
    }
}
