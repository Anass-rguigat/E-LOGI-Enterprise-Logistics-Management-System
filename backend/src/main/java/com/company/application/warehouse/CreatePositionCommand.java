package com.company.application.warehouse;

public record CreatePositionCommand(
        String code,
        String name,
        PositionStatus status,
        JobFamily jobFamily,
        SeniorityLevel seniorityLevel,
        Boolean supervisory,
        Boolean requiresForkliftCertification,
        Boolean requiresHazmatTraining,
        Integer headcountPlanned,
        ShiftPattern shiftPattern,
        String description
) implements PositionWritable {
}
