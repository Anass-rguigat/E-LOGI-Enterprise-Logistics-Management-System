package com.company.application.product.web;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.product.ProductCommands.UpsertUnitConversionCommand;
import com.company.application.product.UnitConversion;
import com.company.application.product.UnitConversionService;
import com.company.application.product.UnitOfMeasure;
import com.company.application.product.UnitOfMeasureRepository;

@RestController
@RequestMapping("/api/v1/unit-conversions")
public class UnitConversionController {

    private final UnitConversionService conversionService;
    private final UnitOfMeasureRepository unitOfMeasureRepository;

    public UnitConversionController(
            UnitConversionService conversionService,
            UnitOfMeasureRepository unitOfMeasureRepository
    ) {
        this.conversionService = conversionService;
        this.unitOfMeasureRepository = unitOfMeasureRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public List<UnitConversionResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active
    ) {
        List<UnitConversion> list = conversionService.search(q, active);
        Map<UUID, UnitOfMeasure> units = loadUnits(list);
        return list.stream()
                .map(c -> UnitConversionResponse.from(
                        c, units.get(c.getFromUomId()), units.get(c.getToUomId())))
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_READ + "')")
    @Transactional(readOnly = true)
    public UnitConversionResponse get(@PathVariable UUID id) {
        UnitConversion c = conversionService.get(id);
        UnitOfMeasure from = unitOfMeasureRepository.findById(c.getFromUomId()).orElse(null);
        UnitOfMeasure to = unitOfMeasureRepository.findById(c.getToUomId()).orElse(null);
        return UnitConversionResponse.from(c, from, to);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public UnitConversionResponse create(@Valid @RequestBody UnitConversionRequest request) {
        UnitConversion c = conversionService.create(toCommand(request));
        return get(c.getId());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public UnitConversionResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody UnitConversionRequest request
    ) {
        conversionService.update(id, toCommand(request));
        return get(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.PRODUCT_CATEGORY_MANAGE + "')")
    public void delete(@PathVariable UUID id) {
        conversionService.softDelete(id);
    }

    private static UpsertUnitConversionCommand toCommand(UnitConversionRequest r) {
        return new UpsertUnitConversionCommand(
                r.fromUomId(), r.toUomId(), r.factor(), r.description(), r.active());
    }

    private Map<UUID, UnitOfMeasure> loadUnits(List<UnitConversion> list) {
        Set<UUID> ids = list.stream()
                .flatMap(c -> Stream.of(c.getFromUomId(), c.getToUomId()))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, UnitOfMeasure> map = new HashMap<>();
        if (!ids.isEmpty()) {
            for (UnitOfMeasure u : unitOfMeasureRepository.findAllById(ids)) {
                map.put(u.getId(), u);
            }
        }
        return map;
    }
}
