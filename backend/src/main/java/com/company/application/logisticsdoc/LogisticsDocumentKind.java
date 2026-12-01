package com.company.application.logisticsdoc;

import java.util.Locale;

public enum LogisticsDocumentKind {
    GOODS_RECEPTION,
    RECEPTION_DISCREPANCY,
    STOCK_TRANSFER,
    INTERNAL_MOVEMENT,
    INVENTORY_COUNT_SHEET,
    INVENTORY_ADJUSTMENT,
    STOCK_MOVEMENT_REPORT,
    PICKING_LIST,
    PACKING_LIST,
    TRANSPORT_ORDER,
    TRIP_SHEET,
    SHIPMENT,
    LOADING_MANIFEST,
    DISPATCH_NOTE,
    DELIVERY_NOTE,
    TRANSPORT_DOCUMENT,
    POD,
    DELIVERY_RECEIPT,
    RETURN_DELIVERY,
    TRANSPORT_INCIDENT;

    public String getTitle() {
        return name().replace('_', ' ');
    }

    public String getTitleFr() {
        return switch (this) {
            case GOODS_RECEPTION -> "Bon de réception";
            case RECEPTION_DISCREPANCY -> "Écarts de réception";
            case STOCK_TRANSFER -> "Transfert de stock";
            case INTERNAL_MOVEMENT -> "Mouvement interne";
            case INVENTORY_COUNT_SHEET -> "Fiche d'inventaire";
            case INVENTORY_ADJUSTMENT -> "Ajustement d'inventaire";
            case STOCK_MOVEMENT_REPORT -> "Rapport de mouvement";
            case PICKING_LIST -> "Liste de prélèvement";
            case PACKING_LIST -> "Liste de colisage";
            case TRANSPORT_ORDER -> "Ordre de transport";
            case TRIP_SHEET -> "Feuille de route";
            case SHIPMENT -> "Expédition";
            case LOADING_MANIFEST -> "Manifeste de chargement";
            case DISPATCH_NOTE -> "Bon d'expédition";
            case DELIVERY_NOTE -> "Bon de livraison";
            case TRANSPORT_DOCUMENT -> "Document de transport";
            case POD -> "Preuve de livraison (POD)";
            case DELIVERY_RECEIPT -> "Accusé de réception";
            case RETURN_DELIVERY -> "Retour marchandises";
            case TRANSPORT_INCIDENT -> "Incident transport";
        };
    }

    public String pdfTitle() {
        return getTitleFr().toUpperCase(Locale.FRANCE);
    }
}