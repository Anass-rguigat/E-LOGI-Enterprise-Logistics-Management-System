package com.company.application.logisticsdoc;

import java.util.EnumSet;
import java.util.Set;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;

final class LogisticsDocumentKindRules {

    private LogisticsDocumentKindRules() {
    }

    static void validateSourceType(LogisticsDocumentKind kind, LogisticsSourceEntityType sourceType) {
        if (sourceType == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "sourceEntityType is required");
        }
        if (!allowedSourceTypes(kind).contains(sourceType)) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Document kind " + kind + " does not support source type " + sourceType
            );
        }
    }

    static Set<LogisticsSourceEntityType> allowedSourceTypes(LogisticsDocumentKind kind) {
        return switch (kind) {
            case GOODS_RECEPTION, RECEPTION_DISCREPANCY -> EnumSet.of(LogisticsSourceEntityType.RECEPTION);
            case STOCK_TRANSFER, INTERNAL_MOVEMENT, STOCK_MOVEMENT_REPORT, INVENTORY_ADJUSTMENT ->
                    EnumSet.of(
                            LogisticsSourceEntityType.WAREHOUSE_MOVEMENT,
                            LogisticsSourceEntityType.STOCK_MOVEMENT_QUERY
                    );
            case PICKING_LIST, PACKING_LIST -> EnumSet.of(
                    LogisticsSourceEntityType.WAREHOUSE_MOVEMENT,
                    LogisticsSourceEntityType.WAREHOUSE_TASK
            );
            case INVENTORY_COUNT_SHEET -> EnumSet.of(LogisticsSourceEntityType.INVENTORY_COUNT);
            case TRANSPORT_ORDER, TRANSPORT_DOCUMENT ->
                    EnumSet.of(LogisticsSourceEntityType.TMS_REQUEST, LogisticsSourceEntityType.TMS_TRIP);
            case TRIP_SHEET -> EnumSet.of(LogisticsSourceEntityType.TMS_TRIP);
            case SHIPMENT -> EnumSet.of(LogisticsSourceEntityType.TMS_SHIPMENT);
            case LOADING_MANIFEST, DISPATCH_NOTE -> EnumSet.of(LogisticsSourceEntityType.TMS_LOADING_PLAN);
            case DELIVERY_NOTE, POD, DELIVERY_RECEIPT -> EnumSet.of(
                    LogisticsSourceEntityType.TMS_TRIP,
                    LogisticsSourceEntityType.TMS_SHIPMENT
            );
            case RETURN_DELIVERY -> EnumSet.of(LogisticsSourceEntityType.TMS_RETURN);
            case TRANSPORT_INCIDENT -> EnumSet.of(LogisticsSourceEntityType.TMS_INCIDENT);
        };
    }
}