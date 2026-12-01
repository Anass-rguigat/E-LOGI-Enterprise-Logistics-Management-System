package com.company.application.attendance;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AttendanceExceptionService {

    private static final List<AttendanceStatus> EXCEPTION_STATUSES = List.of(
            AttendanceStatus.LATE,
            AttendanceStatus.EARLY_DEPARTURE,
            AttendanceStatus.INCOMPLETE,
            AttendanceStatus.ABSENT
    );

    private final AttendanceRecordRepository attendanceRecordRepository;
    private final AttendanceCorrectionRepository correctionRepository;
    private final AttendanceScopeService scopeService;

    public AttendanceExceptionService(
            AttendanceRecordRepository attendanceRecordRepository,
            AttendanceCorrectionRepository correctionRepository,
            AttendanceScopeService scopeService
    ) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.correctionRepository = correctionRepository;
        this.scopeService = scopeService;
    }

    @Transactional(readOnly = true)
    public Page<AttendanceRecord> listExceptions(
            UUID actorUserId,
            LocalDate dateFrom,
            LocalDate dateTo,
            Pageable pageable
    ) {
        UUID scopeWarehouseId = scopeService.scopeWarehouseId(actorUserId);
        Page<AttendanceRecord> page = attendanceRecordRepository.findExceptions(
                dateFrom, dateTo, EXCEPTION_STATUSES, scopeWarehouseId, pageable);

        // Also surface records that have pending corrections (may already be in page).
        Page<AttendanceCorrection> pending = correctionRepository.search(
                CorrectionStatus.PENDING, null, scopeWarehouseId, Pageable.unpaged());
        if (pending.isEmpty()) {
            return page;
        }

        java.util.LinkedHashMap<UUID, AttendanceRecord> merged = new java.util.LinkedHashMap<>();
        for (AttendanceRecord r : page.getContent()) {
            merged.put(r.getId(), r);
        }
        for (AttendanceCorrection c : pending.getContent()) {
            attendanceRecordRepository.findByIdAndDeletedAtIsNull(c.getAttendanceId()).ifPresent(r -> {
                if (dateFrom != null && r.getAttendanceDate().isBefore(dateFrom)) {
                    return;
                }
                if (dateTo != null && r.getAttendanceDate().isAfter(dateTo)) {
                    return;
                }
                merged.putIfAbsent(r.getId(), r);
            });
        }
        List<AttendanceRecord> content = List.copyOf(merged.values());
        return new PageImpl<>(content, pageable, Math.max(page.getTotalElements(), content.size()));
    }
}
