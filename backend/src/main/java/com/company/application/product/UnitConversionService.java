package com.company.application.product;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.product.ProductCommands.UpsertUnitConversionCommand;

@Service
public class UnitConversionService {

    private final UnitConversionRepository conversionRepository;
    private final UnitOfMeasureService unitOfMeasureService;

    public UnitConversionService(
            UnitConversionRepository conversionRepository,
            UnitOfMeasureService unitOfMeasureService
    ) {
        this.conversionRepository = conversionRepository;
        this.unitOfMeasureService = unitOfMeasureService;
    }

    @Transactional(readOnly = true)
    public List<UnitConversion> search(String q, Boolean active) {
        return conversionRepository.search(normalizeQ(q), active);
    }

    @Transactional(readOnly = true)
    public UnitConversion get(UUID id) {
        return conversionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Unit conversion not found"));
    }

    @Transactional
    public UnitConversion create(UpsertUnitConversionCommand command) {
        UUID fromId = requireUom(command.fromUomId()).getId();
        UUID toId = requireUom(command.toUomId()).getId();
        if (fromId.equals(toId)) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to UOM must differ");
        }
        BigDecimal factor = requireFactor(command.factor());
        if (conversionRepository.existsByFromUomIdAndToUomIdAndDeletedAtIsNull(fromId, toId)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Conversion already exists for this pair");
        }
        UnitConversion c = new UnitConversion();
        c.setFromUomId(fromId);
        c.setToUomId(toId);
        c.setFactor(factor);
        c.setDescription(blankToEmpty(command.description()));
        c.setActive(command.active() == null || command.active());
        return conversionRepository.save(c);
    }

    @Transactional
    public UnitConversion update(UUID id, UpsertUnitConversionCommand command) {
        UnitConversion c = get(id);
        if (command.fromUomId() != null) {
            c.setFromUomId(requireUom(command.fromUomId()).getId());
        }
        if (command.toUomId() != null) {
            c.setToUomId(requireUom(command.toUomId()).getId());
        }
        if (c.getFromUomId().equals(c.getToUomId())) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "from and to UOM must differ");
        }
        if (command.factor() != null) {
            c.setFactor(requireFactor(command.factor()));
        }
        if (conversionRepository.existsByFromUomIdAndToUomIdAndIdNotAndDeletedAtIsNull(
                c.getFromUomId(), c.getToUomId(), id)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Conversion already exists for this pair");
        }
        if (command.description() != null) {
            c.setDescription(blankToEmpty(command.description()));
        }
        if (command.active() != null) {
            c.setActive(command.active());
        }
        return conversionRepository.save(c);
    }

    @Transactional
    public void softDelete(UUID id) {
        UnitConversion c = get(id);
        c.setActive(false);
        c.setDeletedAt(Instant.now());
        conversionRepository.save(c);
    }

    private UnitOfMeasure requireUom(UUID id) {
        if (id == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "UOM id is required");
        }
        return unitOfMeasureService.get(id);
    }

    private static BigDecimal requireFactor(BigDecimal factor) {
        if (factor == null || factor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "factor must be > 0");
        }
        return factor;
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }
}
