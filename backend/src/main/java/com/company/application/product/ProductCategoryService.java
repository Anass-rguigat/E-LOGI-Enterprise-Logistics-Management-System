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
import com.company.application.product.ProductCommands.UpsertCategoryCommand;

@Service
public class ProductCategoryService {

    private final ProductCategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public ProductCategoryService(
            ProductCategoryRepository categoryRepository,
            ProductRepository productRepository
    ) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public Page<ProductCategory> search(String q, Boolean active, Pageable pageable) {
        return categoryRepository.search(normalizeQ(q), active, pageable);
    }

    @Transactional(readOnly = true)
    public List<ProductCategory> listActive() {
        return categoryRepository.findByActiveTrueAndDeletedAtIsNullOrderByNameAsc();
    }

    @Transactional(readOnly = true)
    public ProductCategory get(UUID id) {
        return categoryRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product category not found"));
    }

    @Transactional
    public ProductCategory create(UpsertCategoryCommand command) {
        String name = requireName(command.name());
        String code = command.code() == null || command.code().isBlank()
                ? nextCodeFromName(name)
                : requireCode(command.code());
        if (categoryRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Category code already exists");
        }
        ProductCategory category = new ProductCategory();
        category.setCode(code);
        category.setName(name);
        category.setDescription(blankToEmpty(command.description()));
        category.setActive(command.active() == null || command.active());
        return categoryRepository.save(category);
    }

    @Transactional
    public ProductCategory update(UUID id, UpsertCategoryCommand command) {
        ProductCategory category = get(id);
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code());
            if (categoryRepository.existsByCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(code, id)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Category code already exists");
            }
            category.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            category.setName(requireName(command.name()));
        }
        if (command.description() != null) {
            category.setDescription(blankToEmpty(command.description()));
        }
        if (command.active() != null) {
            category.setActive(command.active());
        }
        return categoryRepository.save(category);
    }

    @Transactional
    public void softDelete(UUID id) {
        ProductCategory category = get(id);
        long inUse = productRepository.countByCategoryIdAndDeletedAtIsNull(id);
        if (inUse > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT,
                    "Cannot delete category: " + inUse + " product(s) still use it"
            );
        }
        category.setActive(false);
        category.setDeletedAt(Instant.now());
        categoryRepository.save(category);
    }

    private String nextCodeFromName(String name) {
        String base = slugCode(name, 48);
        if (base.isBlank()) {
            base = "CAT";
        }
        String candidate = base;
        int suffix = 2;
        while (categoryRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(candidate)) {
            candidate = base + "_" + suffix;
            suffix++;
        }
        return candidate;
    }

    private static String requireCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Code is required");
        }
        String normalized = slugCode(code, 64);
        if (normalized.isBlank() || !normalized.matches("[A-Z0-9_\\-]+")) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Code must be letters, digits, underscore or hyphen (max 64)"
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
