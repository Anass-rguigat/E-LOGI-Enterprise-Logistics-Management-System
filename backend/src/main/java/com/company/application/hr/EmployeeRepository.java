package com.company.application.hr;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeRepository extends JpaRepository<Employee, UUID> {

    Optional<Employee> findByIdAndDeletedAtIsNull(UUID id);

    Optional<Employee> findByUserIdAndDeletedAtIsNull(UUID userId);

    boolean existsByEmployeeNumberIgnoreCaseAndDeletedAtIsNull(String employeeNumber);

    boolean existsByEmployeeNumberIgnoreCaseAndIdNotAndDeletedAtIsNull(String employeeNumber, UUID id);

    @Query(value = """
            select coalesce(max(cast(substring(employee_number from 5) as integer)), 0)
            from employees
            where employee_number ~ '^EMP-[0-9]+$'
            """, nativeQuery = true)
    long findMaxEmployeeSequence();

    @Query("""
            select case when count(e) > 0 then true else false end from Employee e
            where e.deletedAt is null and lower(e.email) = lower(:email)
            """)
    boolean existsByEmailIgnoreCaseActive(@Param("email") String email);

    @Query("""
            select case when count(e) > 0 then true else false end from Employee e
            where e.deletedAt is null and lower(e.email) = lower(:email) and e.id <> :id
            """)
    boolean existsByEmailIgnoreCaseActiveExcluding(
            @Param("email") String email,
            @Param("id") UUID id
    );

    @Query("""
            select e from Employee e
            where e.deletedAt is null
              and (:status is null or e.employmentStatus = :status)
              and (:warehouseId is null or e.warehouseId = :warehouseId)
              and (:departmentId is null or e.departmentId = :departmentId)
              and (
                :q is null or :q = ''
                or lower(e.employeeNumber) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.firstName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.lastName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.email) like lower(concat('%', cast(:q as string), '%'))
              )
            """)
    Page<Employee> search(
            @Param("q") String q,
            @Param("status") EmploymentStatus status,
            @Param("warehouseId") UUID warehouseId,
            @Param("departmentId") UUID departmentId,
            Pageable pageable
    );

    @Query("""
            select e from Employee e
            where e.deletedAt is null
              and e.userId is null
              and (
                :q is null or :q = ''
                or lower(e.employeeNumber) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.firstName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.lastName) like lower(concat('%', cast(:q as string), '%'))
                or lower(e.email) like lower(concat('%', cast(:q as string), '%'))
              )
            order by e.lastName asc, e.firstName asc
            """)
    Page<Employee> searchUnlinked(@Param("q") String q, Pageable pageable);
}
