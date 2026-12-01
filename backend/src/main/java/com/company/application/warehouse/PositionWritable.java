package com.company.application.warehouse;

interface PositionWritable {
    PositionStatus status();

    JobFamily jobFamily();

    SeniorityLevel seniorityLevel();

    Boolean supervisory();

    Boolean requiresForkliftCertification();

    Boolean requiresHazmatTraining();

    Integer headcountPlanned();

    ShiftPattern shiftPattern();

    String description();
}
