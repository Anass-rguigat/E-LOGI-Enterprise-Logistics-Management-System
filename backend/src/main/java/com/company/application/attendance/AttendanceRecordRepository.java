package com.company.application.attendance;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, UUID> {

    Optional<AttendanceRecord> findByIdAndDeletedAtIsNull(UUID id);

    Optional<AttendanceRecord> findByEmployeeIdAndAttendanceDateAndDeletedAtIsNull(
            UUID employeeId,
            LocalDate attendanceDate
    );

    @Query("""
            select r from AttendanceRecord r
            where r.deletedAt is null
              and r.employeeId = :employeeId
              and r.checkInAt is not null
              and r.checkOutAt is null
            order by r.attendanceDate desc, r.createdAt desc
            """)
    List<AttendanceRecord> findOpenSessions(@Param("employeeId") UUID employeeId);

    @Query("""
            select r from AttendanceRecord r
            where r.deletedAt is null
              and r.employeeId = :employeeId
              and r.attendanceDate >= coalesce(:dateFrom, r.attendanceDate)
              and r.attendanceDate <= coalesce(:dateTo, r.attendanceDate)
            """)
    Page<AttendanceRecord> findHistory(
            @Param("employeeId") UUID employeeId,
            @Param("dateFrom") LocalDate dateFrom,
            @Param("dateTo") LocalDate dateTo,
            Pageable pageable
    );

    /**
     * Optional LocalDate filters use coalesce (not {@code :param is null}) so PostgreSQL
     * can type-bind parameters. Same for UUID/enum optionals via cast-to-string null checks
     * where needed is avoided by coalesce-style equality.
     */
    @Query("""
            select r from AttendanceRecord r, Employee e
            where r.deletedAt is null
              and e.deletedAt is null
              and r.employeeId = e.id
              and r.attendanceDate >= coalesce(:dateFrom, r.attendanceDate)
              and r.attendanceDate <= coalesce(:dateTo, r.attendanceDate)
              and (:employeeId is null or r.employeeId = :employeeId)
              and (:warehouseId is null or e.warehouseId = :warehouseId)
              and (:departmentId is null or e.departmentId = :departmentId)
              and (:shiftId is null or r.shiftId = :shiftId)
              and (:attendanceStatus is null or r.attendanceStatus = :attendanceStatus)
              and (:validationStatus is null or r.validationStatus = :validationStatus)
              and (
                :scopeWarehouseId is null or e.warehouseId = :scopeWarehouseId
              )
              and (
                :q is null or :q = ''
                or lower(e.employeeNumber) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.firstName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.lastName) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<AttendanceRecord> search(
            @Param("dateFrom") LocalDate dateFrom,
            @Param("dateTo") LocalDate dateTo,
            @Param("employeeId") UUID employeeId,
            @Param("warehouseId") UUID warehouseId,
            @Param("departmentId") UUID departmentId,
            @Param("shiftId") UUID shiftId,
            @Param("attendanceStatus") AttendanceStatus attendanceStatus,
            @Param("validationStatus") ValidationStatus validationStatus,
            @Param("q") String q,
            @Param("scopeWarehouseId") UUID scopeWarehouseId,
            Pageable pageable
    );

    @Query("""
            select count(r) from AttendanceRecord r, Employee e
            where r.deletedAt is null
              and e.deletedAt is null
              and r.employeeId = e.id
              and r.attendanceDate = :date
              and (:scopeWarehouseId is null or e.warehouseId = :scopeWarehouseId)
              and r.attendanceStatus = :status
            """)
    long countByDateAndStatus(
            @Param("date") LocalDate date,
            @Param("status") AttendanceStatus status,
            @Param("scopeWarehouseId") UUID scopeWarehouseId
    );

    @Query("""
            select count(r) from AttendanceRecord r, Employee e
            where r.deletedAt is null
              and e.deletedAt is null
              and r.employeeId = e.id
              and r.attendanceDate = :date
              and (:scopeWarehouseId is null or e.warehouseId = :scopeWarehouseId)
              and r.validationStatus = :status
            """)
    long countByDateAndValidation(
            @Param("date") LocalDate date,
            @Param("status") ValidationStatus status,
            @Param("scopeWarehouseId") UUID scopeWarehouseId
    );

    @Query("""
            select count(r) from AttendanceRecord r, Employee e
            where r.deletedAt is null
              and e.deletedAt is null
              and r.employeeId = e.id
              and r.attendanceDate = :date
              and (:scopeWarehouseId is null or e.warehouseId = :scopeWarehouseId)
            """)
    long countByDate(
            @Param("date") LocalDate date,
            @Param("scopeWarehouseId") UUID scopeWarehouseId
    );

    @Query("""
            select r from AttendanceRecord r, Employee e
            where r.deletedAt is null
              and e.deletedAt is null
              and r.employeeId = e.id
              and r.attendanceDate >= coalesce(:dateFrom, r.attendanceDate)
              and r.attendanceDate <= coalesce(:dateTo, r.attendanceDate)
              and (:scopeWarehouseId is null or e.warehouseId = :scopeWarehouseId)
              and (
                r.attendanceStatus in :statuses
                or (r.checkInAt is null and r.checkOutAt is not null)
                or (r.checkInAt is not null and r.checkOutAt is null)
              )
            """)
    Page<AttendanceRecord> findExceptions(
            @Param("dateFrom") LocalDate dateFrom,
            @Param("dateTo") LocalDate dateTo,
            @Param("statuses") List<AttendanceStatus> statuses,
            @Param("scopeWarehouseId") UUID scopeWarehouseId,
            Pageable pageable
    );

    @Query("""
            select count(r) from AttendanceRecord r
            where r.deletedAt is null
              and r.attendanceDate >= :from
              and r.attendanceDate <= :to
              and r.attendanceStatus = :status
            """)
    long countByMonthAndStatus(
            @Param("from") LocalDate from,
            @Param("to") LocalDate to,
            @Param("status") AttendanceStatus status
    );

    @Query("""
            select count(r) from AttendanceRecord r
            where r.deletedAt is null
              and r.attendanceDate >= :from
              and r.attendanceDate <= :to
              and r.validationStatus = :status
            """)
    long countByMonthAndValidation(
            @Param("from") LocalDate from,
            @Param("to") LocalDate to,
            @Param("status") ValidationStatus status
    );

    @Query("""
            select r from AttendanceRecord r
            where r.deletedAt is null
              and r.attendanceDate >= :from
              and r.attendanceDate <= :to
              and r.validationStatus = :fromStatus
            """)
    List<AttendanceRecord> findByMonthAndValidation(
            @Param("from") LocalDate from,
            @Param("to") LocalDate to,
            @Param("fromStatus") ValidationStatus fromStatus
    );

    boolean existsByEmployeeIdAndAttendanceDateAndDeletedAtIsNull(UUID employeeId, LocalDate attendanceDate);

    boolean existsByEmployeeIdAndAttendanceDateAndIdNotAndDeletedAtIsNull(
            UUID employeeId,
            LocalDate attendanceDate,
            UUID id
    );
}
