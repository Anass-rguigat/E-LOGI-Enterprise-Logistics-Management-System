package com.company.application.attendance;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AttendanceCorrectionRepository extends JpaRepository<AttendanceCorrection, UUID> {

    Optional<AttendanceCorrection> findById(UUID id);

    List<AttendanceCorrection> findByAttendanceIdAndStatus(UUID attendanceId, CorrectionStatus status);

    boolean existsByAttendanceIdAndStatus(UUID attendanceId, CorrectionStatus status);

    @Query("""
            select c from AttendanceCorrection c, AttendanceRecord r, Employee e
            where c.attendanceId = r.id
              and r.employeeId = e.id
              and r.deletedAt is null
              and e.deletedAt is null
              and (:status is null or c.status = :status)
              and (:employeeId is null or r.employeeId = :employeeId)
              and (:scopeWarehouseId is null or e.warehouseId = :scopeWarehouseId)
            """)
    Page<AttendanceCorrection> search(
            @Param("status") CorrectionStatus status,
            @Param("employeeId") UUID employeeId,
            @Param("scopeWarehouseId") UUID scopeWarehouseId,
            Pageable pageable
    );

    @Query("""
            select count(c) from AttendanceCorrection c, AttendanceRecord r
            where c.attendanceId = r.id
              and r.deletedAt is null
              and c.status = :status
              and r.attendanceDate >= :from
              and r.attendanceDate <= :to
            """)
    long countByStatusInMonth(
            @Param("status") CorrectionStatus status,
            @Param("from") java.time.LocalDate from,
            @Param("to") java.time.LocalDate to
    );
}
