package com.company.application.product;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.product.ProductCommands.UpsertUnitCommand;

@Service
public class UnitOfMeasureService {

    private final UnitOfMeasureRepository unitRepository;
    private final ProductRepository productRepository;

    public UnitOfMeasureService(
            UnitOfMeasureRepository unitRepository,
            ProductRepository productRepository
    ) {
        this.unitRepository = unitRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public Page<UnitOfMeasure> search(String q, Boolean active, Pageable pageable) {
        return unitRepository.search(normalizeQ(q), active, pageable);
    }

    @Transactional(readOnly = true)
    public List<UnitOfMeasure> listActive() {
        return unitRepository.findByActiveTrueAndDeletedAtIsNullOrderByCodeAsc();
    }

    @Transactional(readOnly = true)
    public UnitOfMeasure get(UUID id) {
        return unitRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Unit of measure not found"));
    }

    @Transactional
    public UnitOfMeasure create(UpsertUnitCommand command) {
        String name = requireName(command.name());
        String code = command.code() == null || command.code().isBlank()
                ? nextCodeFromName(name)
                : requireCode(command.code());
        if (unitRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Unit code already exists");
        }
        UnitOfMeasure unit = new UnitOfMeasure();
        unit.setCode(code);
        unit.setName(name);
        unit.setDescription(blankToEmpty(command.description()));
        unit.setActive(command.active() == null || command.active());
        return unitRepository.save(unit);
    }

    @Transactional
    public UnitOfMeasure update(UUID id, UpsertUnitCommand command) {
        UnitOfMeasure unit = get(id);
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code());
            if (unitRepository.existsByCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(code, id)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Unit code already exists");
            }
            unit.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            unit.setName(requireName(command.name()));
        }
        if (command.description() != null) {
            unit.setDescription(blankToEmpty(command.description()));
        }
        if (command.active() != null) {
            unit.setActive(command.active());
        }
        return unitRepository.save(unit);
    }

    @Transactional
    public void softDelete(UUID id) {
        UnitOfMeasure unit = get(id);
        long inUse = productRepository.countByUnitOfMeasureIdAndDeletedAtIsNull(id);
        if (inUse > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "Cannot delete unit: " + inUse + " product(s) still use it"
            );
        }
        unit.setActive(false);
        unit.setDeletedAt(Instant.now());
        unitRepository.save(unit);
    }

    private String nextCodeFromName(String name) {
        String base = slugCode(name, 24);
        if (base.isBlank()) {
            base = "UOM";
        }
        String candidate = base;
        int suffix = 2;
        while (unitRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(candidate)) {
            candidate = base + "_" + suffix;
            suffix++;
        }
        return candidate;
    }

    private static String requireCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Code is required");
        }
        String normalized = slugCode(code, 32);
        if (normalized.isBlank() || !normalized.matches("[A-Z0-9_\\-]+")) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Code must be letters, digits, underscore or hyphen (max 32)"
            );
        }
        return normalized;
    }

    private static String slugCode(String value, int maxLen) {
        String normalized = value.trim().toUpperCase(Locale.ROOT)
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("^_+|_+$", "");
        if (normalized.length() > maxLen) {
            normalized = normalized.substring(0, maxLen).replaceAll("_+$", "");
        }
        return normalized;
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Name is required");
        }
        return name.trim();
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
