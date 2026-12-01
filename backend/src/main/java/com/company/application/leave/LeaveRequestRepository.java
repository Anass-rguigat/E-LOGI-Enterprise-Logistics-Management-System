package com.company.application.leave;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, UUID> {

    Optional<LeaveRequest> findByIdAndDeletedAtIsNull(UUID id);

    @Query("""
            select case when count(l) > 0 then true else false end from LeaveRequest l
            where l.deletedAt is null
              and l.employeeId = :employeeId
              and l.status in (com.company.application.leave.LeaveStatus.PENDING,
                               com.company.application.leave.LeaveStatus.APPROVED)
              and l.startDate <= :endDate
              and l.endDate >= :startDate
              and (:excludeId is null or l.id <> :excludeId)
            """)
    boolean existsOverlapping(
            @Param("employeeId") UUID employeeId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            @Param("excludeId") UUID excludeId
    );

    @Query("""
            select l from LeaveRequest l
            join com.company.application.hr.Employee e on e.id = l.employeeId
            where l.deletedAt is null
              and e.deletedAt is null
              and (:status is null or l.status = :status)
              and (:employeeId is null or l.employeeId = :employeeId)
              and (:leaveType is null or l.leaveType = :leaveType)
              and (:warehouseId is null or e.warehouseId = :warehouseId)
              and l.endDate >= coalesce(:dateFrom, l.endDate)
              and l.startDate <= coalesce(:dateTo, l.startDate)
              and (
                :q is null or :q = ''
                or lower(l.reason) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.firstName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.lastName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.employeeNumber) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<LeaveRequest> search(
            @Param("q") String q,
            @Param("status") LeaveStatus status,
            @Param("employeeId") UUID employeeId,
            @Param("leaveType") LeaveType leaveType,
            @Param("warehouseId") UUID warehouseId,
            @Param("dateFrom") LocalDate dateFrom,
            @Param("dateTo") LocalDate dateTo,
            Pageable pageable
    );
}
