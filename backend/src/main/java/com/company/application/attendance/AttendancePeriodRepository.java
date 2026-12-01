package com.company.application.attendance;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AttendancePeriodRepository extends JpaRepository<AttendancePeriod, UUID> {

    Optional<AttendancePeriod> findByYearAndMonth(int year, int month);

    Optional<AttendancePeriod> findById(UUID id);

    List<AttendancePeriod> findAllByOrderByYearDescMonthDesc();
}
