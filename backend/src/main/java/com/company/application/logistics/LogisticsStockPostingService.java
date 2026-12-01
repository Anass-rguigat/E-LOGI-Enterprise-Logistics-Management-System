package com.company.application.logistics;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.inventory.InventoryCommands;
import com.company.application.inventory.InventoryService;
import com.company.application.inventory.StockLot;
import com.company.application.inventory.StockLotRepository;
import com.company.application.inventory.StockMovementType;
import com.company.application.product.Product;
import com.company.application.product.ProductRepository;
import com.company.application.product.ProductTrackingMode;
import com.company.application.task.WarehouseTask;

@Service
public class LogisticsStockPostingService {

    private final LogisticsRequestRepository requestRepository;
    private final LogisticsRequestLineRepository lineRepository;
    private final LogisticsRequestEventRepository eventRepository;
    private final InventoryService inventoryService;
    private final ProductRepository productRepository;
    private final StockLotRepository lotRepository;

    public LogisticsStockPostingService(
            LogisticsRequestRepository requestRepository,
            LogisticsRequestLineRepository lineRepository,
            LogisticsRequestEventRepository eventRepository,
            InventoryService inventoryService,
            ProductRepository productRepository,
            StockLotRepository lotRepository
    ) {
        this.requestRepository = requestRepository;
        this.lineRepository = lineRepository;
        this.eventRepository = eventRepository;
        this.inventoryService = inventoryService;
        this.productRepository = productRepository;
        this.lotRepository = lotRepository;
    }

    @Transactional
    public void postForCompletedTask(WarehouseTask task, UUID actorUserId) {
        if (task == null || !LogisticsRequestService.DOCUMENT_TYPE.equals(task.getDocumentType())
                || task.getDocumentId() == null) {
            return;
        }
        LogisticsRequest request = requestRepository.findByIdAndDeletedAtIsNull(task.getDocumentId())
                .orElse(null);
        if (request == null) {
            return;
        }

        LogisticsRequestLine line = null;
        if (task.getDocumentLineId() != null) {
            line = lineRepository.findByIdAndRequestId(task.getDocumentLineId(), request.getId())
                    .orElse(null);
        }
        if (line != null && line.getStockPostedAt() != null) {
            return;
        }

        UUID productId = task.getProductId() != null
                ? task.getProductId()
                : (line != null ? line.getProductId() : null);
        BigDecimal qty = task.getQty() != null
                ? task.getQty()
                : (line != null ? line.getQty() : null);
        UUID fromLoc = task.getFromLocationId() != null
                ? task.getFromLocationId()
                : request.getFromLocationId();
        UUID toLoc = task.getToLocationId() != null
                ? task.getToLocationId()
                : request.getToLocationId();

        if (productId == null || qty == null || qty.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        if (fromLoc == null || toLoc == null) {
            appendEvent(
                    request.getId(),
                    LogisticsRequestEventType.STOCK_POSTED,
                    "Stock posting skipped — locations missing on task " + task.getNumber(),
                    actorUserId,
                    Map.of("taskId", task.getId().toString(), "skipped", true)
            );
            return;
        }

        Product product = productRepository.findByIdAndDeletedAtIsNull(productId)
                .orElseThrow(() -> new ApplicationException(ErrorCode.VALIDATION_FAILED, "Product not found"));
        UUID lotId = resolveLotId(product, line != null ? line.getLotHint() : null);

        String reason = "Logistics " + request.getNumber() + " / " + task.getNumber();
        switch (request.getRequestType()) {
            case INTERNAL_MOVE, DEPT_TO_WAREHOUSE -> inventoryService.move(new InventoryCommands.MoveCommand(
                    request.getWarehouseId(),
                    fromLoc,
                    toLoc,
                    productId,
                    lotId,
                    qty,
                    reason,
                    request.getNumber(),
                    actorUserId,
                    StockMovementType.MOVE,
                    LogisticsRequestService.DOCUMENT_TYPE,
                    request.getId()
            ));
            case WAREHOUSE_TRANSFER, WAREHOUSE_TO_WAREHOUSE -> {
                UUID fromWh = request.getFromWarehouseId() != null
                        ? request.getFromWarehouseId()
                        : request.getWarehouseId();
                UUID toWh = request.getToWarehouseId();
                if (toWh == null) {
                    throw new ApplicationException(
                            ErrorCode.VALIDATION_FAILED, "toWarehouseId required for transfer stock posting");
                }
                inventoryService.transfer(new InventoryCommands.TransferCommand(
                        fromWh,
                        toWh,
                        fromLoc,
                        toLoc,
                        productId,
                        lotId,
                        qty,
                        reason,
                        request.getNumber(),
                        actorUserId,
                        LogisticsRequestService.DOCUMENT_TYPE,
                        request.getId()
                ));
            }
        }

        if (line != null) {
            line.setStockPostedAt(Instant.now());
            lineRepository.save(line);
        }
        appendEvent(
                request.getId(),
                LogisticsRequestEventType.STOCK_POSTED,
                "Stock posted for task " + task.getNumber(),
                actorUserId,
                Map.of(
                        "taskId", task.getId().toString(),
                        "productId", productId.toString(),
                        "qty", qty.toPlainString()
                )
        );
    }

    private UUID resolveLotId(Product product, String lotHint) {
        if (product.getTrackingMode() != ProductTrackingMode.LOT) {
            return null;
        }
        if (lotHint == null || lotHint.isBlank()) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "lotHint is required to post stock for LOT-tracked product " + product.getSku());
        }
        StockLot lot = lotRepository
                .findByProductIdAndLotCodeIgnoreCaseAndDeletedAtIsNull(product.getId(), lotHint.trim())
                .orElseThrow(() -> new ApplicationException(
                        ErrorCode.VALIDATION_FAILED, "Lot not found: " + lotHint.trim()));
        return lot.getId();
    }

    private void appendEvent(
            UUID requestId,
            String eventType,
            String message,
            UUID actorUserId,
            Map<String, Object> metadata
    ) {
        LogisticsRequestEvent event = new LogisticsRequestEvent();
        event.setRequestId(requestId);
        event.setEventType(eventType);
        event.setMessage(message);
        event.setActorUserId(actorUserId);
        event.setMetadata(metadata == null ? new LinkedHashMap<>() : new LinkedHashMap<>(metadata));
        eventRepository.save(event);
    }
}
