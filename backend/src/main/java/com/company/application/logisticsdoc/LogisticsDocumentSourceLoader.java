package com.company.application.logisticsdoc;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.count.InventoryCount;
import com.company.application.count.InventoryCountLine;
import com.company.application.count.InventoryCountLineRepository;
import com.company.application.count.InventoryCountRepository;
import com.company.application.movement.WarehouseMovement;
import com.company.application.movement.WarehouseMovementLine;
import com.company.application.movement.WarehouseMovementLineRepository;
import com.company.application.movement.WarehouseMovementRepository;
import com.company.application.movement.WarehouseMovementType;
import com.company.application.product.Product;
import com.company.application.product.ProductRepository;
import com.company.application.reception.Reception;
import com.company.application.reception.ReceptionDiscrepancy;
import com.company.application.reception.ReceptionDiscrepancyRepository;
import com.company.application.reception.ReceptionLine;
import com.company.application.reception.ReceptionLineRepository;
import com.company.application.reception.ReceptionRepository;
import com.company.application.task.WarehouseTask;
import com.company.application.task.WarehouseTaskRepository;
import com.company.application.tms.TmsIncident;
import com.company.application.tms.TmsIncidentRepository;
import com.company.application.tms.TmsLoadingPlan;
import com.company.application.tms.TmsLoadingPlanLine;
import com.company.application.tms.TmsLoadingPlanLineRepository;
import com.company.application.tms.TmsLoadingPlanRepository;
import com.company.application.tms.TmsReturnGoods;
import com.company.application.tms.TmsReturnGoodsRepository;
import com.company.application.tms.TmsShipment;
import com.company.application.tms.TmsShipmentRepository;
import com.company.application.tms.TmsTransportRequest;
import com.company.application.tms.TmsTransportRequestRepository;
import com.company.application.tms.TmsTrip;
import com.company.application.tms.TmsTripRepository;
import com.company.application.tms.TmsUnloadConfirmation;
import com.company.application.tms.TmsUnloadConfirmationRepository;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseRepository;

@Component
public class LogisticsDocumentSourceLoader {

    private final ReceptionRepository receptionRepository;
    private final ReceptionLineRepository receptionLineRepository;
    private final ReceptionDiscrepancyRepository receptionDiscrepancyRepository;
    private final WarehouseMovementRepository movementRepository;
    private final WarehouseMovementLineRepository movementLineRepository;
    private final InventoryCountRepository countRepository;
    private final InventoryCountLineRepository countLineRepository;
    private final WarehouseTaskRepository taskRepository;
    private final TmsTransportRequestRepository requestRepository;
    private final TmsTripRepository tripRepository;
    private final TmsShipmentRepository shipmentRepository;
    private final TmsLoadingPlanRepository loadingPlanRepository;
    private final TmsLoadingPlanLineRepository loadingPlanLineRepository;
    private final TmsReturnGoodsRepository returnGoodsRepository;
    private final TmsIncidentRepository incidentRepository;
    private final TmsUnloadConfirmationRepository unloadConfirmationRepository;
    private final WarehouseRepository warehouseRepository;
    private final ProductRepository productRepository;

    public LogisticsDocumentSourceLoader(
            ReceptionRepository receptionRepository,
            ReceptionLineRepository receptionLineRepository,
            ReceptionDiscrepancyRepository receptionDiscrepancyRepository,
            WarehouseMovementRepository movementRepository,
            WarehouseMovementLineRepository movementLineRepository,
            InventoryCountRepository countRepository,
            InventoryCountLineRepository countLineRepository,
            WarehouseTaskRepository taskRepository,
            TmsTransportRequestRepository requestRepository,
            TmsTripRepository tripRepository,
            TmsShipmentRepository shipmentRepository,
            TmsLoadingPlanRepository loadingPlanRepository,
            TmsLoadingPlanLineRepository loadingPlanLineRepository,
            TmsReturnGoodsRepository returnGoodsRepository,
            TmsIncidentRepository incidentRepository,
            TmsUnloadConfirmationRepository unloadConfirmationRepository,
            WarehouseRepository warehouseRepository,
            ProductRepository productRepository
    ) {
        this.receptionRepository = receptionRepository;
        this.receptionLineRepository = receptionLineRepository;
        this.receptionDiscrepancyRepository = receptionDiscrepancyRepository;
        this.movementRepository = movementRepository;
        this.movementLineRepository = movementLineRepository;
        this.countRepository = countRepository;
        this.countLineRepository = countLineRepository;
        this.taskRepository = taskRepository;
        this.requestRepository = requestRepository;
        this.tripRepository = tripRepository;
        this.shipmentRepository = shipmentRepository;
        this.loadingPlanRepository = loadingPlanRepository;
        this.loadingPlanLineRepository = loadingPlanLineRepository;
        this.returnGoodsRepository = returnGoodsRepository;
        this.incidentRepository = incidentRepository;
        this.unloadConfirmationRepository = unloadConfirmationRepository;
        this.warehouseRepository = warehouseRepository;
        this.productRepository = productRepository;
    }

    public LogisticsDocumentResolvedSource resolve(
            LogisticsDocumentKind kind,
            LogisticsSourceEntityType sourceType,
            UUID sourceId
    ) {
        if (sourceId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "sourceEntityId is required");
        }
        LogisticsDocumentKindRules.validateSourceType(kind, sourceType);
        try {
            return switch (sourceType) {
                case RECEPTION -> resolveReception(kind, sourceId);
                case WAREHOUSE_MOVEMENT -> resolveMovement(kind, sourceId);
                case INVENTORY_COUNT -> resolveCount(kind, sourceId);
                case WAREHOUSE_TASK -> resolveTask(kind, sourceId);
                case TMS_REQUEST -> resolveRequest(kind, sourceId);
                case TMS_TRIP -> resolveTrip(kind, sourceId);
                case TMS_SHIPMENT -> resolveShipment(kind, sourceId);
                case TMS_LOADING_PLAN -> resolveLoadingPlan(kind, sourceId);
                case TMS_RETURN -> resolveReturn(kind, sourceId);
                case TMS_INCIDENT -> resolveIncident(kind, sourceId);
                case STOCK_MOVEMENT_QUERY -> resolveStockQuerySummary(kind, sourceId);
            };
        } catch (ResourceNotFoundException ex) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Source " + sourceType + " " + sourceId + " not found: " + ex.getMessage()
            );
        } catch (ApplicationException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            if (ex instanceof ApplicationException) {
                throw ex;
            }
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Failed to load source " + sourceType + " for document " + kind + ": " + ex.getMessage()
            );
        }
    }

    private LogisticsDocumentResolvedSource resolveReception(LogisticsDocumentKind kind, UUID receptionId) {
        Reception reception = receptionRepository.findByIdAndDeletedAtIsNull(receptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Reception not found"));
        UUID orgId = organisationForWarehouse(reception.getWarehouseId());
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Réception", reception.getNumber());
        headers.put("Statut", labelFr(reception.getStatus()));
        headers.put("Réf. externe", blankDash(reception.getExternalRef()));
        headers.put("Transporteur", blankDash(reception.getCarrierRef()));

        Map<String, Object> meta = new HashMap<>();
        meta.put("receptionId", reception.getId());
        meta.put("warehouseId", reception.getWarehouseId());
        meta.put("status", reception.getStatus().name());

        List<String> lineHeaders;
        List<List<String>> lines;
        String title = kind.pdfTitle();

        if (kind == LogisticsDocumentKind.RECEPTION_DISCREPANCY) {
            List<ReceptionDiscrepancy> discrepancies =
                    receptionDiscrepancyRepository.findByReceptionIdOrderByCreatedAtAsc(receptionId);
            lineHeaders = List.of("#", "Type", "Message", "Résolution");
            lines = new ArrayList<>();
            int i = 1;
            for (ReceptionDiscrepancy d : discrepancies) {
                lines.add(List.of(
                        String.valueOf(i++),
                        labelFr(d.getDiscrepancyType()),
                        d.getMessage(),
                        blankDash(d.getResolutionNotes())
                ));
            }
            title = kind.getTitleFr() + " — " + reception.getNumber();
        } else {
            List<ReceptionLine> receptionLines =
                    receptionLineRepository.findByReceptionIdOrderByLineNoAsc(receptionId);
            Map<UUID, Product> products = loadProducts(receptionLines.stream().map(ReceptionLine::getProductId).toList());
            lineHeaders = List.of("Ligne", "SKU", "Produit", "Qté reçue", "Notes");
            lines = new ArrayList<>();
            for (ReceptionLine line : receptionLines) {
                Product p = products.get(line.getProductId());
                lines.add(List.of(
                        String.valueOf(line.getLineNo()),
                        p != null ? p.getSku() : "—",
                        p != null ? p.getName() : line.getProductId().toString(),
                        qty(line.getQtyReceived()),
                        blankDash(line.getNotes())
                ));
            }
            title = kind.getTitleFr() + " — " + reception.getNumber();
        }

        return new LogisticsDocumentResolvedSource(
                orgId,
                reception.getWarehouseId(),
                title,
                reception.getNumber(),
                meta,
                headers,
                lineHeaders,
                lines,
                deliverySignature(kind)
        );
    }

    private LogisticsDocumentResolvedSource resolveMovement(LogisticsDocumentKind kind, UUID movementId) {
        WarehouseMovement movement = movementRepository.findByIdAndDeletedAtIsNull(movementId)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse movement not found"));
        UUID orgId = organisationForWarehouse(movement.getFromWarehouseId());
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Mouvement", movement.getNumber());
        headers.put("Type", labelFr(movement.getMovementType()));
        headers.put("Statut", labelFr(movement.getStatus()));
        headers.put("Référence", blankDash(movement.getReference()));
        headers.put("Motif", blankDash(movement.getReason()));

        Map<String, Object> meta = new HashMap<>();
        meta.put("movementId", movement.getId());
        meta.put("movementType", movement.getMovementType().name());
        meta.put("fromWarehouseId", movement.getFromWarehouseId());
        meta.put("toWarehouseId", movement.getToWarehouseId());

        List<WarehouseMovementLine> movementLines =
                movementLineRepository.findByMovementIdOrderByLineNoAsc(movementId);
        Map<UUID, Product> products = loadProducts(movementLines.stream().map(WarehouseMovementLine::getProductId).toList());

        List<String> lineHeaders = List.of("Ligne", "SKU", "Produit", "Quantité", "Notes");
        List<List<String>> lines = new ArrayList<>();
        for (WarehouseMovementLine line : movementLines) {
            Product p = products.get(line.getProductId());
            lines.add(List.of(
                    String.valueOf(line.getLineNo()),
                    p != null ? p.getSku() : "—",
                    p != null ? p.getName() : line.getProductId().toString(),
                    qty(line.getQty()),
                    blankDash(line.getNotes())
            ));
        }

        String title = pickMovementTitle(kind, movement);
        return new LogisticsDocumentResolvedSource(
                orgId,
                movement.getFromWarehouseId(),
                title,
                movement.getNumber(),
                meta,
                headers,
                lineHeaders,
                lines,
                deliverySignature(kind)
        );
    }

    private static String pickMovementTitle(LogisticsDocumentKind kind, WarehouseMovement movement) {
        if (kind == LogisticsDocumentKind.STOCK_TRANSFER
                && movement.getMovementType() != WarehouseMovementType.TRANSFER) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "STOCK_TRANSFER requires a TRANSFER movement, got " + movement.getMovementType()
            );
        }
        if (kind == LogisticsDocumentKind.INTERNAL_MOVEMENT
                && movement.getMovementType() == WarehouseMovementType.TRANSFER) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "INTERNAL_MOVEMENT cannot use TRANSFER movements"
            );
        }
        return kind.getTitleFr() + " — " + movement.getNumber();
    }

    private LogisticsDocumentResolvedSource resolveCount(LogisticsDocumentKind kind, UUID countId) {
        InventoryCount count = countRepository.findByIdAndDeletedAtIsNull(countId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory count not found"));
        UUID orgId = organisationForWarehouse(count.getWarehouseId());
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Inventaire", count.getNumber());
        headers.put("Portée", labelFr(count.getCountScope()));
        headers.put("Mode", labelFr(count.getCountMode()));
        headers.put("Statut", labelFr(count.getStatus()));

        List<InventoryCountLine> countLines = countLineRepository.findByCountIdOrderByLineNoAsc(countId);
        Map<UUID, Product> products = loadProducts(countLines.stream().map(InventoryCountLine::getProductId).toList());
        List<String> lineHeaders = List.of("Ligne", "SKU", "Produit", "Système", "Compté", "Écart");
        List<List<String>> lines = new ArrayList<>();
        for (InventoryCountLine line : countLines) {
            Product p = products.get(line.getProductId());
            lines.add(List.of(
                    String.valueOf(line.getLineNo()),
                    p != null ? p.getSku() : "—",
                    p != null ? p.getName() : line.getProductId().toString(),
                    qty(line.getSystemQty()),
                    line.getCountedQty() != null ? qty(line.getCountedQty()) : "—",
                    line.getVarianceQty() != null ? qty(line.getVarianceQty()) : "—"
            ));
        }

        Map<String, Object> meta = Map.of(
                "countId", count.getId(),
                "warehouseId", count.getWarehouseId(),
                "status", count.getStatus().name()
        );

        return new LogisticsDocumentResolvedSource(
                orgId,
                count.getWarehouseId(),
                kind.getTitleFr() + " — " + count.getNumber(),
                count.getNumber(),
                meta,
                headers,
                lineHeaders,
                lines,
                false
        );
    }

    private LogisticsDocumentResolvedSource resolveTask(LogisticsDocumentKind kind, UUID taskId) {
        WarehouseTask task = taskRepository.findByIdAndDeletedAtIsNull(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse task not found"));
        UUID orgId = organisationForWarehouse(task.getWarehouseId());
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Tâche", task.getNumber());
        headers.put("Type", labelFr(task.getTaskType()));
        headers.put("Priorité", labelFr(task.getPriority()));
        headers.put("Statut", labelFr(task.getStatus()));
        headers.put("Titre", blankDash(task.getTitle()));

        Map<String, Object> meta = Map.of(
                "taskId", task.getId(),
                "taskType", task.getTaskType().name(),
                "warehouseId", task.getWarehouseId()
        );

        return new LogisticsDocumentResolvedSource(
                orgId,
                task.getWarehouseId(),
                kind.getTitleFr() + " — " + task.getNumber(),
                task.getNumber(),
                meta,
                headers,
                List.of(),
                List.of(),
                false
        );
    }

    private LogisticsDocumentResolvedSource resolveRequest(LogisticsDocumentKind kind, UUID requestId) {
        TmsTransportRequest request = requestRepository.findByIdAndDeletedAtIsNull(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Transport request not found"));
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Demande", request.getNumber());
        headers.put("Titre", blankDash(request.getTitle()));
        headers.put("Priorité", labelFr(request.getPriority()));
        headers.put("Statut", labelFr(request.getStatus()));
        headers.put("Référence", blankDash(request.getReference()));

        Map<String, Object> meta = Map.of(
                "requestId", request.getId(),
                "status", request.getStatus().name()
        );

        return new LogisticsDocumentResolvedSource(
                request.getOrganisationId(),
                null,
                kind.getTitleFr() + " — " + request.getNumber(),
                request.getNumber(),
                meta,
                headers,
                List.of(),
                List.of(),
                kind == LogisticsDocumentKind.TRANSPORT_DOCUMENT
        );
    }

    private LogisticsDocumentResolvedSource resolveTrip(LogisticsDocumentKind kind, UUID tripId) {
        TmsTrip trip = tripRepository.findByIdAndDeletedAtIsNull(tripId)
                .orElseThrow(() -> new ResourceNotFoundException("Trip not found"));
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Trajet", trip.getNumber());
        headers.put("Titre", blankDash(trip.getTitle()));
        headers.put("Statut", labelFr(trip.getStatus()));
        headers.put("Priorité", labelFr(trip.getPriority()));
        headers.put("Type de service", labelFr(trip.getServiceType()));

        List<TmsUnloadConfirmation> unloads = unloadConfirmationRepository.findByTripIdOrderByConfirmedAtDesc(tripId);
        if (kind == LogisticsDocumentKind.POD || kind == LogisticsDocumentKind.DELIVERY_RECEIPT) {
            for (TmsUnloadConfirmation u : unloads) {
                headers.put("Colis déchargés", String.valueOf(u.getUnloadedPackages()));
                headers.put("Palettes déchargées", String.valueOf(u.getUnloadedPallets()));
                headers.put("Confirmé le", u.getConfirmedAt() != null ? u.getConfirmedAt().toString() : "—");
                break;
            }
        }

        Map<String, Object> meta = new HashMap<>();
        meta.put("tripId", trip.getId());
        meta.put("status", trip.getStatus().name());

        return new LogisticsDocumentResolvedSource(
                trip.getOrganisationId(),
                null,
                kind.getTitleFr() + " — " + trip.getNumber(),
                trip.getNumber(),
                meta,
                headers,
                List.of(),
                List.of(),
                deliverySignature(kind)
        );
    }

    private LogisticsDocumentResolvedSource resolveShipment(LogisticsDocumentKind kind, UUID shipmentId) {
        TmsShipment shipment = shipmentRepository.findByIdAndDeletedAtIsNull(shipmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Shipment not found"));
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Expédition", shipment.getNumber());
        headers.put("Titre", blankDash(shipment.getTitle()));
        headers.put("Statut", labelFr(shipment.getStatus()));
        headers.put("Réf. client", blankDash(shipment.getCustomerReference()));

        Map<String, Object> meta = Map.of(
                "shipmentId", shipment.getId(),
                "status", shipment.getStatus().name()
        );

        return new LogisticsDocumentResolvedSource(
                shipment.getOrganisationId(),
                null,
                kind.getTitleFr() + " — " + shipment.getNumber(),
                shipment.getNumber(),
                meta,
                headers,
                List.of(),
                List.of(),
                deliverySignature(kind)
        );
    }

    private LogisticsDocumentResolvedSource resolveLoadingPlan(LogisticsDocumentKind kind, UUID planId) {
        TmsLoadingPlan plan = loadingPlanRepository.findByIdAndDeletedAtIsNull(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Loading plan not found"));
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Plan", plan.getNumber());
        headers.put("Trajet", plan.getTripId() != null ? plan.getTripId().toString() : "—");
        headers.put("Statut", labelFr(plan.getStatus()));
        headers.put("Zone", blankDash(plan.getZoneCode()));

        List<TmsLoadingPlanLine> planLines =
                loadingPlanLineRepository.findByPlanIdAndDeletedAtIsNullOrderByLoadSequenceAsc(planId);
        List<String> lineHeaders = List.of("Seq.", "Expédition", "Code-barres", "Colis", "Palettes", "Statut");
        List<List<String>> lines = new ArrayList<>();
        for (TmsLoadingPlanLine line : planLines) {
            lines.add(List.of(
                    String.valueOf(line.getLoadSequence()),
                    line.getShipmentNumber(),
                    blankDash(line.getBarcode()),
                    String.valueOf(line.getPlannedPackages()),
                    String.valueOf(line.getPlannedPallets()),
                    labelFr(line.getLineStatus())
            ));
        }

        Map<String, Object> meta = Map.of(
                "planId", plan.getId(),
                "tripId", plan.getTripId(),
                "status", plan.getStatus().name()
        );

        return new LogisticsDocumentResolvedSource(
                plan.getOrganisationId(),
                null,
                kind.getTitleFr() + " — " + plan.getNumber(),
                plan.getNumber(),
                meta,
                headers,
                lineHeaders,
                lines,
                false
        );
    }

    private LogisticsDocumentResolvedSource resolveReturn(LogisticsDocumentKind kind, UUID returnId) {
        TmsReturnGoods ret = returnGoodsRepository.findByIdAndDeletedAtIsNull(returnId)
                .orElseThrow(() -> new ResourceNotFoundException("Return goods not found"));
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Retour", ret.getNumber());
        headers.put("Motif", blankDash(ret.getReason()));
        headers.put("Quantité", String.valueOf(ret.getQuantity()));
        headers.put("Statut", labelFr(ret.getStatus()));

        Map<String, Object> meta = Map.of(
                "returnId", ret.getId(),
                "status", ret.getStatus().name()
        );

        return new LogisticsDocumentResolvedSource(
                ret.getOrganisationId(),
                null,
                kind.getTitleFr() + " — " + ret.getNumber(),
                ret.getNumber(),
                meta,
                headers,
                List.of(),
                List.of(),
                true
        );
    }

    private LogisticsDocumentResolvedSource resolveIncident(LogisticsDocumentKind kind, UUID incidentId) {
        TmsIncident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException("Transport incident not found"));
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Incident", incident.getNumber());
        headers.put("Catégorie", labelFr(incident.getCategory()));
        headers.put("Sévérité", labelFr(incident.getSeverity()));
        headers.put("Statut", labelFr(incident.getStatus()));
        headers.put("Description", blankDash(incident.getDescription()));

        Map<String, Object> meta = Map.of(
                "incidentId", incident.getId(),
                "status", incident.getStatus().name()
        );

        return new LogisticsDocumentResolvedSource(
                incident.getOrganisationId(),
                null,
                kind.getTitleFr() + " — " + incident.getNumber(),
                incident.getNumber(),
                meta,
                headers,
                List.of(),
                List.of(),
                false
        );
    }

    private LogisticsDocumentResolvedSource resolveStockQuerySummary(LogisticsDocumentKind kind, UUID queryId) {
        LinkedHashMap<String, String> headers = new LinkedHashMap<>();
        headers.put("Source", "Mouvements de stock");
        headers.put("Périmètre", "Organisation");

        Map<String, Object> meta = Map.of("queryId", queryId);

        return new LogisticsDocumentResolvedSource(
                null,
                null,
                kind.getTitleFr(),
                queryId.toString(),
                meta,
                headers,
                List.of(),
                List.of(),
                false
        );
    }

    private UUID organisationForWarehouse(UUID warehouseId) {
        if (warehouseId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Warehouse id is missing on source entity");
        }
        Warehouse warehouse = warehouseRepository.findByIdAndDeletedAtIsNull(warehouseId)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));
        return warehouse.getOrganisationId();
    }

    private Map<UUID, Product> loadProducts(List<UUID> productIds) {
        Set<UUID> ids = productIds.stream().filter(id -> id != null).collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return Map.of();
        }
        return productRepository.findAllById(ids).stream()
                .filter(p -> p.getDeletedAt() == null)
                .collect(Collectors.toMap(Product::getId, Function.identity()));
    }

    private static boolean deliverySignature(LogisticsDocumentKind kind) {
        return kind == LogisticsDocumentKind.DELIVERY_NOTE
                || kind == LogisticsDocumentKind.POD
                || kind == LogisticsDocumentKind.DELIVERY_RECEIPT;
    }

    private static String qty(BigDecimal value) {
        if (value == null) {
            return "0";
        }
        return value.stripTrailingZeros().toPlainString();
    }

    private static String blankDash(String value) {
        if (value == null || value.isBlank()) {
            return "—";
        }
        return value.trim();
    }

    /** Operator-facing French labels for enums printed on official PDFs. */
    private static String labelFr(Enum<?> value) {
        if (value == null) {
            return "—";
        }
        return switch (value.name()) {
            case "DRAFT" -> "Brouillon";
            case "OPEN" -> "Ouvert";
            case "PLANNED" -> "Planifié";
            case "SCHEDULED" -> "Planifié";
            case "ASSIGNED" -> "Affecté";
            case "IN_PROGRESS", "INPROGRESS", "STARTED", "ACTIVE" -> "En cours";
            case "PENDING" -> "En attente";
            case "SUBMITTED" -> "Soumis";
            case "CONFIRMED" -> "Confirmé";
            case "APPROVED" -> "Approuvé";
            case "VALIDATED" -> "Validé";
            case "ISSUED" -> "Émis";
            case "SIGNED" -> "Signé";
            case "COMPLETED", "DONE", "FINISHED" -> "Terminé";
            case "CLOSED" -> "Clôturé";
            case "CANCELLED", "CANCELED", "VOID" -> "Annulé";
            case "ARCHIVED" -> "Archivé";
            case "REJECTED" -> "Rejeté";
            case "FAILED" -> "Échoué";
            case "DELAYED" -> "Retardé";
            case "ON_HOLD" -> "En pause";
            case "RECEIVED" -> "Reçu";
            case "PARTIAL" -> "Partiel";
            case "DISCREPANCY" -> "Écart";
            case "LOW" -> "Basse";
            case "MEDIUM", "NORMAL" -> "Normale";
            case "HIGH" -> "Haute";
            case "CRITICAL", "URGENT" -> "Critique";
            case "TRANSFER" -> "Transfert";
            case "ADJUSTMENT" -> "Ajustement";
            case "PICKING" -> "Prélèvement";
            case "PACKING" -> "Conditionnement";
            case "PUTAWAY" -> "Rangement";
            case "FULL" -> "Complet";
            case "CYCLE" -> "Tournant";
            case "SPOT" -> "Ponctuel";
            case "MANUAL" -> "Manuel";
            case "SYSTEM" -> "Système";
            case "DAMAGE", "DAMAGED" -> "Dommage";
            case "SHORTAGE" -> "Manquant";
            case "OVERAGE" -> "Excédent";
            case "QUALITY" -> "Qualité";
            case "DELAY" -> "Retard";
            case "ACCIDENT" -> "Accident";
            case "OTHER" -> "Autre";
            case "LOADED" -> "Chargé";
            case "UNLOADED" -> "Déchargé";
            case "IN_TRANSIT" -> "En transit";
            case "DELIVERED" -> "Livré";
            case "RETURNED" -> "Retourné";
            default -> humanizeEnum(value.name());
        };
    }

    private static String humanizeEnum(String raw) {
        if (raw == null || raw.isBlank()) {
            return "—";
        }
        String[] parts = raw.trim().toLowerCase(java.util.Locale.ROOT).split("_+");
        StringBuilder sb = new StringBuilder();
        for (String part : parts) {
            if (part.isBlank()) {
                continue;
            }
            if (!sb.isEmpty()) {
                sb.append(' ');
            }
            sb.append(Character.toUpperCase(part.charAt(0))).append(part.substring(1));
        }
        return sb.toString();
    }
}