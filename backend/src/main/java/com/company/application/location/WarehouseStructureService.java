package com.company.application.location;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.location.LocationCommands.AdjustOccupancyCommand;
import com.company.application.location.LocationCommands.CapacityAlert;
import com.company.application.location.LocationCommands.CapacitySummary;
import com.company.application.location.LocationCommands.LayoutAisle;
import com.company.application.location.LocationCommands.LayoutArea;
import com.company.application.location.LocationCommands.LayoutRack;
import com.company.application.location.LocationCommands.LayoutZone;
import com.company.application.location.LocationCommands.StructureLayout;
import com.company.application.location.LocationCommands.StructureSummary;
import com.company.application.location.LocationCommands.UpsertAisleCommand;
import com.company.application.location.LocationCommands.UpsertAreaCommand;
import com.company.application.location.LocationCommands.UpsertLocationCommand;
import com.company.application.location.LocationCommands.UpsertRackCommand;
import com.company.application.location.LocationCommands.UpsertShelfCommand;
import com.company.application.location.LocationCommands.UpsertZoneCommand;
import com.company.application.warehouse.Warehouse;
import com.company.application.warehouse.WarehouseService;

@Service
public class WarehouseStructureService {

    private final WarehouseService warehouseService;
    private final StorageZoneRepository zoneRepository;
    private final StorageAreaRepository areaRepository;
    private final StorageAisleRepository aisleRepository;
    private final StorageRackRepository rackRepository;
    private final StorageShelfRepository shelfRepository;
    private final StorageLocationRepository locationRepository;

    public WarehouseStructureService(
            WarehouseService warehouseService,
            StorageZoneRepository zoneRepository,
            StorageAreaRepository areaRepository,
            StorageAisleRepository aisleRepository,
            StorageRackRepository rackRepository,
            StorageShelfRepository shelfRepository,
            StorageLocationRepository locationRepository
    ) {
        this.warehouseService = warehouseService;
        this.zoneRepository = zoneRepository;
        this.areaRepository = areaRepository;
        this.aisleRepository = aisleRepository;
        this.rackRepository = rackRepository;
        this.shelfRepository = shelfRepository;
        this.locationRepository = locationRepository;
    }

    @Transactional(readOnly = true)
    public StructureSummary summary(UUID warehouseId) {
        requireWarehouse(warehouseId);
        long zones = zoneRepository.countByWarehouseIdAndDeletedAtIsNull(warehouseId);
        long areas = areaRepository.countByWarehouseIdAndDeletedAtIsNull(warehouseId);
        long aisles = aisleRepository.countByWarehouseIdAndDeletedAtIsNull(warehouseId);
        long locations = locationRepository.countByWarehouseIdAndDeletedAtIsNull(warehouseId);
        List<StorageZone> zoneList = zoneRepository.findByWarehouseIdAndDeletedAtIsNullOrderByCodeAsc(warehouseId);
        long racks = 0;
        long shelves = 0;
        for (StorageZone zone : zoneList) {
            List<StorageRack> rackList = rackRepository.findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(zone.getId());
            racks += rackList.size();
            for (StorageRack rack : rackList) {
                shelves += shelfRepository.countByRackIdAndDeletedAtIsNull(rack.getId());
            }
        }
        return new StructureSummary(warehouseId, zones, areas, aisles, racks, shelves, locations);
    }

    @Transactional(readOnly = true)
    public CapacitySummary capacity(UUID warehouseId) {
        Warehouse warehouse = warehouseService.get(warehouseId);
        List<Object[]> rows = locationRepository.aggregateCapacity(warehouseId);
        Object[] row = rows.isEmpty() ? null : rows.getFirst();

        long locationCount = toLong(row, 0);
        long withVolume = toLong(row, 1);
        long withWeight = toLong(row, 2);
        long withQty = toLong(row, 3);
        BigDecimal configuredVolume = toDecimal(row, 4);
        BigDecimal configuredWeight = toDecimal(row, 5);
        long configuredQty = toLong(row, 6);
        BigDecimal usedVolume = toDecimal(row, 7);
        BigDecimal usedWeight = toDecimal(row, 8);
        long usedQty = toLong(row, 9);

        BigDecimal warehouseCapacity = warehouse.getStorageCapacityM3();
        BigDecimal configuredUtilizationPct = utilizationPct(configuredVolume, warehouseCapacity);
        BigDecimal liveUtilizationPct = utilizationPct(usedVolume, warehouseCapacity);

        List<CapacityAlert> alerts = buildCapacityAlerts(
                warehouseCapacity,
                configuredUtilizationPct,
                liveUtilizationPct,
                locationCount,
                withVolume,
                withWeight,
                withQty
        );

        return new CapacitySummary(
                warehouseId,
                warehouse.getTotalAreaSqm(),
                warehouseCapacity,
                locationCount,
                withVolume,
                withWeight,
                withQty,
                configuredVolume,
                configuredWeight,
                configuredQty,
                usedVolume,
                usedWeight,
                usedQty,
                configuredUtilizationPct,
                liveUtilizationPct,
                alerts
        );
    }

    @Transactional(readOnly = true)
    public StructureLayout layout(UUID warehouseId) {
        requireWarehouse(warehouseId);
        List<StorageZone> zones = zoneRepository.findByWarehouseIdAndDeletedAtIsNullOrderByCodeAsc(warehouseId);
        List<LayoutZone> layoutZones = new ArrayList<>();
        for (StorageZone zone : zones) {
            List<StorageArea> areas = areaRepository.findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(zone.getId());
            List<LayoutArea> layoutAreas = new ArrayList<>();
            long zoneAisles = 0;
            long zoneRacks = 0;
            long zoneShelves = 0;
            long zoneLocations = 0;
            for (StorageArea area : areas) {
                List<StorageAisle> aisles = aisleRepository.findByAreaIdAndDeletedAtIsNullOrderByCodeAsc(area.getId());
                List<LayoutAisle> layoutAisles = new ArrayList<>();
                long areaRacks = 0;
                long areaShelves = 0;
                long areaLocations = 0;
                for (StorageAisle aisle : aisles) {
                    List<StorageRack> racks = rackRepository.findByAisleIdAndDeletedAtIsNullOrderByCodeAsc(aisle.getId());
                    List<LayoutRack> layoutRacks = new ArrayList<>();
                    long aisleShelves = 0;
                    long aisleLocations = 0;
                    for (StorageRack rack : racks) {
                        List<StorageShelf> shelves =
                                shelfRepository.findByRackIdAndDeletedAtIsNullOrderByLevelNoAscCodeAsc(rack.getId());
                        long shelfCount = shelves.size();
                        long locationCount = 0;
                        for (StorageShelf shelf : shelves) {
                            locationCount += locationRepository.countByShelfIdAndDeletedAtIsNull(shelf.getId());
                        }
                        aisleShelves += shelfCount;
                        aisleLocations += locationCount;
                        layoutRacks.add(new LayoutRack(
                                rack.getId(),
                                rack.getCode(),
                                rack.getName(),
                                rack.isActive(),
                                shelfCount,
                                locationCount
                        ));
                    }
                    areaRacks += racks.size();
                    areaShelves += aisleShelves;
                    areaLocations += aisleLocations;
                    layoutAisles.add(new LayoutAisle(
                            aisle.getId(),
                            aisle.getCode(),
                            aisle.getName(),
                            aisle.isActive(),
                            racks.size(),
                            aisleShelves,
                            aisleLocations,
                            layoutRacks
                    ));
                }
                zoneAisles += aisles.size();
                zoneRacks += areaRacks;
                zoneShelves += areaShelves;
                zoneLocations += areaLocations;
                layoutAreas.add(new LayoutArea(
                        area.getId(),
                        area.getCode(),
                        area.getName(),
                        area.isActive(),
                        aisles.size(),
                        areaRacks,
                        areaShelves,
                        areaLocations,
                        layoutAisles
                ));
            }
            BigDecimal[] map = resolveMapRect(zone);
            layoutZones.add(new LayoutZone(
                    zone.getId(),
                    zone.getCode(),
                    zone.getName(),
                    zone.getZoneType(),
                    zone.isActive(),
                    map[0],
                    map[1],
                    map[2],
                    map[3],
                    areas.size(),
                    zoneAisles,
                    zoneRacks,
                    zoneShelves,
                    zoneLocations,
                    layoutAreas
            ));
        }
        return new StructureLayout(warehouseId, layoutZones);
    }

    // ── Zones ──────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<StorageZone> listZones(UUID warehouseId) {
        requireWarehouse(warehouseId);
        return zoneRepository.findByWarehouseIdAndDeletedAtIsNullOrderByCodeAsc(warehouseId);
    }

    @Transactional(readOnly = true)
    public StorageZone getZone(UUID zoneId) {
        return zoneRepository.findByIdAndDeletedAtIsNull(zoneId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage zone not found"));
    }

    @Transactional
    public StorageZone createZone(UUID warehouseId, UpsertZoneCommand command) {
        requireWarehouseActive(warehouseId);
        String name = requireName(command.name());
        String code = command.code() == null || command.code().isBlank()
                ? nextSequentialCode("Z", zoneRepository.findByWarehouseIdAndDeletedAtIsNullOrderByCodeAsc(warehouseId)
                .stream().map(StorageZone::getCode).toList())
                : requireCode(command.code(), 32);
        if (zoneRepository.existsByWarehouseIdAndCodeIgnoreCaseAndDeletedAtIsNull(warehouseId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Zone code already exists in this warehouse");
        }
        ZoneType zoneType = command.zoneType() == null ? ZoneType.STORAGE : command.zoneType();
        StorageZone zone = new StorageZone();
        zone.setWarehouseId(warehouseId);
        zone.setCode(code);
        zone.setName(name);
        zone.setZoneType(zoneType);
        zone.setActive(command.active() == null || command.active());
        applyMap(zone, command, true);
        zone.setNotes(blankToEmpty(command.notes()));
        return zoneRepository.save(zone);
    }

    @Transactional
    public StorageZone updateZone(UUID zoneId, UpsertZoneCommand command) {
        StorageZone zone = getZone(zoneId);
        requireWarehouseActive(zone.getWarehouseId());
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code(), 32);
            if (zoneRepository.existsByWarehouseIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    zone.getWarehouseId(), code, zoneId)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Zone code already exists in this warehouse");
            }
            zone.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            zone.setName(requireName(command.name()));
        }
        if (command.zoneType() != null) {
            zone.setZoneType(command.zoneType());
        }
        applyMap(zone, command, false);
        if (command.active() != null) {
            zone.setActive(command.active());
        }
        if (command.notes() != null) {
            zone.setNotes(blankToEmpty(command.notes()));
        }
        return zoneRepository.save(zone);
    }

    @Transactional
    public void softDeleteZone(UUID zoneId) {
        StorageZone zone = getZone(zoneId);
        requireWarehouseActive(zone.getWarehouseId());
        long areas = areaRepository.countByZoneIdAndDeletedAtIsNull(zoneId);
        if (areas > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT, "Cannot delete zone: " + areas + " storage area(s) still exist");
        }
        zone.setActive(false);
        zone.setDeletedAt(Instant.now());
        zoneRepository.save(zone);
    }

    // ── Storage areas ──────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<StorageArea> listAreas(UUID zoneId) {
        getZone(zoneId);
        return areaRepository.findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(zoneId);
    }

    @Transactional(readOnly = true)
    public StorageArea getArea(UUID areaId) {
        return areaRepository.findByIdAndDeletedAtIsNull(areaId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage area not found"));
    }

    @Transactional
    public StorageArea createArea(UUID zoneId, UpsertAreaCommand command) {
        StorageZone zone = getZone(zoneId);
        requireWarehouseActive(zone.getWarehouseId());
        String name = requireName(command.name());
        String code = command.code() == null || command.code().isBlank()
                ? nextSequentialCode("A", areaRepository.findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(zoneId)
                .stream().map(StorageArea::getCode).toList())
                : requireCode(command.code(), 32);
        if (areaRepository.existsByZoneIdAndCodeIgnoreCaseAndDeletedAtIsNull(zoneId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Area code already exists in this zone");
        }
        StorageArea area = new StorageArea();
        area.setWarehouseId(zone.getWarehouseId());
        area.setZoneId(zoneId);
        area.setCode(code);
        area.setName(name);
        area.setActive(command.active() == null || command.active());
        area.setNotes(blankToEmpty(command.notes()));
        return areaRepository.save(area);
    }

    @Transactional
    public StorageArea updateArea(UUID areaId, UpsertAreaCommand command) {
        StorageArea area = getArea(areaId);
        requireWarehouseActive(area.getWarehouseId());
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code(), 32);
            if (areaRepository.existsByZoneIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    area.getZoneId(), code, areaId)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Area code already exists in this zone");
            }
            area.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            area.setName(requireName(command.name()));
        }
        if (command.active() != null) {
            area.setActive(command.active());
        }
        if (command.notes() != null) {
            area.setNotes(blankToEmpty(command.notes()));
        }
        return areaRepository.save(area);
    }

    @Transactional
    public void softDeleteArea(UUID areaId) {
        StorageArea area = getArea(areaId);
        requireWarehouseActive(area.getWarehouseId());
        long aisles = aisleRepository.countByAreaIdAndDeletedAtIsNull(areaId);
        if (aisles > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT, "Cannot delete area: " + aisles + " aisle(s) still exist");
        }
        area.setActive(false);
        area.setDeletedAt(Instant.now());
        areaRepository.save(area);
    }

    // ── Aisles ─────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<StorageAisle> listAisles(UUID areaId) {
        getArea(areaId);
        return aisleRepository.findByAreaIdAndDeletedAtIsNullOrderByCodeAsc(areaId);
    }

    @Transactional(readOnly = true)
    public StorageAisle getAisle(UUID aisleId) {
        return aisleRepository.findByIdAndDeletedAtIsNull(aisleId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage aisle not found"));
    }

    @Transactional
    public StorageAisle createAisle(UUID areaId, UpsertAisleCommand command) {
        StorageArea area = getArea(areaId);
        requireWarehouseActive(area.getWarehouseId());
        String name = requireName(command.name());
        String code = command.code() == null || command.code().isBlank()
                ? nextSequentialCode("AIS", aisleRepository.findByAreaIdAndDeletedAtIsNullOrderByCodeAsc(areaId)
                .stream().map(StorageAisle::getCode).toList())
                : requireCode(command.code(), 32);
        if (aisleRepository.existsByAreaIdAndCodeIgnoreCaseAndDeletedAtIsNull(areaId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Aisle code already exists in this area");
        }
        StorageAisle aisle = new StorageAisle();
        aisle.setWarehouseId(area.getWarehouseId());
        aisle.setZoneId(area.getZoneId());
        aisle.setAreaId(areaId);
        aisle.setCode(code);
        aisle.setName(name);
        aisle.setActive(command.active() == null || command.active());
        aisle.setNotes(blankToEmpty(command.notes()));
        return aisleRepository.save(aisle);
    }

    @Transactional
    public StorageAisle updateAisle(UUID aisleId, UpsertAisleCommand command) {
        StorageAisle aisle = getAisle(aisleId);
        requireWarehouseActive(aisle.getWarehouseId());
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code(), 32);
            if (aisleRepository.existsByAreaIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    aisle.getAreaId(), code, aisleId)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Aisle code already exists in this area");
            }
            aisle.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            aisle.setName(requireName(command.name()));
        }
        if (command.active() != null) {
            aisle.setActive(command.active());
        }
        if (command.notes() != null) {
            aisle.setNotes(blankToEmpty(command.notes()));
        }
        return aisleRepository.save(aisle);
    }

    @Transactional
    public void softDeleteAisle(UUID aisleId) {
        StorageAisle aisle = getAisle(aisleId);
        requireWarehouseActive(aisle.getWarehouseId());
        long racks = rackRepository.countByAisleIdAndDeletedAtIsNull(aisleId);
        if (racks > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT, "Cannot delete aisle: " + racks + " rack(s) still exist");
        }
        aisle.setActive(false);
        aisle.setDeletedAt(Instant.now());
        aisleRepository.save(aisle);
    }

    // ── Racks ──────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<StorageRack> listRacksByZone(UUID zoneId) {
        getZone(zoneId);
        return rackRepository.findByZoneIdAndDeletedAtIsNullOrderByCodeAsc(zoneId);
    }

    @Transactional(readOnly = true)
    public List<StorageRack> listRacksByArea(UUID areaId) {
        getArea(areaId);
        return rackRepository.findByAreaIdAndDeletedAtIsNullOrderByCodeAsc(areaId);
    }

    @Transactional(readOnly = true)
    public List<StorageRack> listRacksByAisle(UUID aisleId) {
        getAisle(aisleId);
        return rackRepository.findByAisleIdAndDeletedAtIsNullOrderByCodeAsc(aisleId);
    }

    @Transactional(readOnly = true)
    public StorageRack getRack(UUID rackId) {
        return rackRepository.findByIdAndDeletedAtIsNull(rackId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage rack not found"));
    }

    @Transactional
    public StorageRack createRack(UUID aisleId, UpsertRackCommand command) {
        StorageAisle aisle = getAisle(aisleId);
        requireWarehouseActive(aisle.getWarehouseId());
        String name = requireName(command.name());
        String code = command.code() == null || command.code().isBlank()
                ? nextSequentialCode("R", rackRepository.findByAisleIdAndDeletedAtIsNullOrderByCodeAsc(aisleId)
                .stream().map(StorageRack::getCode).toList())
                : requireCode(command.code(), 32);
        if (rackRepository.existsByAisleIdAndCodeIgnoreCaseAndDeletedAtIsNull(aisleId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Rack code already exists in this aisle");
        }
        StorageRack rack = new StorageRack();
        rack.setWarehouseId(aisle.getWarehouseId());
        rack.setZoneId(aisle.getZoneId());
        rack.setAreaId(aisle.getAreaId());
        rack.setAisleId(aisleId);
        rack.setCode(code);
        rack.setName(name);
        rack.setActive(command.active() == null || command.active());
        rack.setNotes(blankToEmpty(command.notes()));
        return rackRepository.save(rack);
    }

    @Transactional
    public StorageRack updateRack(UUID rackId, UpsertRackCommand command) {
        StorageRack rack = getRack(rackId);
        requireWarehouseActive(rack.getWarehouseId());
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code(), 32);
            if (rackRepository.existsByAisleIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    rack.getAisleId(), code, rackId)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Rack code already exists in this aisle");
            }
            rack.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            rack.setName(requireName(command.name()));
        }
        if (command.active() != null) {
            rack.setActive(command.active());
        }
        if (command.notes() != null) {
            rack.setNotes(blankToEmpty(command.notes()));
        }
        return rackRepository.save(rack);
    }

    @Transactional
    public void softDeleteRack(UUID rackId) {
        StorageRack rack = getRack(rackId);
        requireWarehouseActive(rack.getWarehouseId());
        long shelves = shelfRepository.countByRackIdAndDeletedAtIsNull(rackId);
        if (shelves > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT, "Cannot delete rack: " + shelves + " shelf(ves) still exist");
        }
        rack.setActive(false);
        rack.setDeletedAt(Instant.now());
        rackRepository.save(rack);
    }

    // ── Shelves ────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<StorageShelf> listShelves(UUID rackId) {
        getRack(rackId);
        return shelfRepository.findByRackIdAndDeletedAtIsNullOrderByLevelNoAscCodeAsc(rackId);
    }

    @Transactional(readOnly = true)
    public StorageShelf getShelf(UUID shelfId) {
        return shelfRepository.findByIdAndDeletedAtIsNull(shelfId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage shelf not found"));
    }

    @Transactional
    public StorageShelf createShelf(UUID rackId, UpsertShelfCommand command) {
        StorageRack rack = getRack(rackId);
        requireWarehouseActive(rack.getWarehouseId());
        String name = requireName(command.name());
        if (command.levelNo() != null && command.levelNo() < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "levelNo must be >= 0");
        }
        String code = command.code() == null || command.code().isBlank()
                ? nextSequentialCode("S", shelfRepository.findByRackIdAndDeletedAtIsNullOrderByLevelNoAscCodeAsc(rackId)
                .stream().map(StorageShelf::getCode).toList())
                : requireCode(command.code(), 32);
        if (shelfRepository.existsByRackIdAndCodeIgnoreCaseAndDeletedAtIsNull(rackId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Shelf code already exists on this rack");
        }
        Integer levelNo = command.levelNo();
        if (levelNo == null) {
            levelNo = (int) shelfRepository.countByRackIdAndDeletedAtIsNull(rackId) + 1;
        }
        StorageShelf shelf = new StorageShelf();
        shelf.setWarehouseId(rack.getWarehouseId());
        shelf.setRackId(rackId);
        shelf.setCode(code);
        shelf.setName(name);
        shelf.setLevelNo(levelNo);
        shelf.setActive(command.active() == null || command.active());
        shelf.setNotes(blankToEmpty(command.notes()));
        return shelfRepository.save(shelf);
    }

    @Transactional
    public StorageShelf updateShelf(UUID shelfId, UpsertShelfCommand command) {
        StorageShelf shelf = getShelf(shelfId);
        requireWarehouseActive(shelf.getWarehouseId());
        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code(), 32);
            if (shelfRepository.existsByRackIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    shelf.getRackId(), code, shelfId)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Shelf code already exists on this rack");
            }
            shelf.setCode(code);
        }
        if (command.name() != null && !command.name().isBlank()) {
            shelf.setName(requireName(command.name()));
        }
        if (command.levelNo() != null) {
            if (command.levelNo() < 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "levelNo must be >= 0");
            }
            shelf.setLevelNo(command.levelNo());
        }
        if (command.active() != null) {
            shelf.setActive(command.active());
        }
        if (command.notes() != null) {
            shelf.setNotes(blankToEmpty(command.notes()));
        }
        return shelfRepository.save(shelf);
    }

    @Transactional
    public void softDeleteShelf(UUID shelfId) {
        StorageShelf shelf = getShelf(shelfId);
        requireWarehouseActive(shelf.getWarehouseId());
        long bins = locationRepository.countByShelfIdAndDeletedAtIsNull(shelfId);
        if (bins > 0) {
            throw new ApplicationException(
                    ErrorCode.CONFLICT, "Cannot delete shelf: " + bins + " location(s) still exist");
        }
        shelf.setActive(false);
        shelf.setDeletedAt(Instant.now());
        shelfRepository.save(shelf);
    }

    // ── Locations (bins) ───────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<StorageLocation> listLocationsByShelf(UUID shelfId) {
        getShelf(shelfId);
        return locationRepository.findByShelfIdAndDeletedAtIsNullOrderByCodeAsc(shelfId);
    }

    @Transactional(readOnly = true)
    public List<StorageLocation> listLocationsByWarehouse(UUID warehouseId) {
        requireWarehouse(warehouseId);
        return locationRepository.findByWarehouseIdAndDeletedAtIsNullOrderByFullCodeAsc(warehouseId);
    }

    @Transactional(readOnly = true)
    public StorageLocation getLocation(UUID locationId) {
        return locationRepository.findByIdAndDeletedAtIsNull(locationId)
                .orElseThrow(() -> new ResourceNotFoundException("Storage location not found"));
    }

    @Transactional
    public StorageLocation createLocation(UUID shelfId, UpsertLocationCommand command) {
        StorageShelf shelf = getShelf(shelfId);
        requireWarehouseActive(shelf.getWarehouseId());
        StorageRack rack = getRack(shelf.getRackId());
        StorageAisle aisle = getAisle(rack.getAisleId());
        StorageArea area = getArea(aisle.getAreaId());
        StorageZone zone = getZone(area.getZoneId());

        String code = command.code() == null || command.code().isBlank()
                ? nextSequentialCode("B", locationRepository.findByShelfIdAndDeletedAtIsNullOrderByCodeAsc(shelfId)
                .stream().map(StorageLocation::getCode).toList())
                : requireCode(command.code(), 32);
        if (locationRepository.existsByShelfIdAndCodeIgnoreCaseAndDeletedAtIsNull(shelfId, code)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Location code already exists on this shelf");
        }

        String fullCode = zone.getCode() + "-" + area.getCode() + "-" + aisle.getCode() + "-"
                + rack.getCode() + "-" + shelf.getCode() + "-" + code;
        if (locationRepository.existsByWarehouseIdAndFullCodeIgnoreCaseAndDeletedAtIsNull(
                shelf.getWarehouseId(), fullCode)) {
            throw new ApplicationException(ErrorCode.CONFLICT, "Full location code already exists");
        }

        LocationType locationType = command.locationType() == null
                ? ZoneOpsRules.defaultLocationType(zone.getZoneType())
                : command.locationType();
        ZoneOpsRules.validateLocationInZone(zone.getZoneType(), locationType);
        LocationStatus status = command.status() == null
                ? ZoneOpsRules.defaultLocationStatus(locationType)
                : command.status();

        validateNonNegative(command.maxWeightKg(), "maxWeightKg");
        validateNonNegative(command.maxVolumeM3(), "maxVolumeM3");
        validateNonNegativeQty(command.maxQty());

        StorageLocation location = new StorageLocation();
        location.setWarehouseId(shelf.getWarehouseId());
        location.setShelfId(shelfId);
        location.setCode(code);
        location.setFullCode(fullCode);
        location.setBarcode(nextBarcode());
        location.setName(command.name() == null || command.name().isBlank() ? fullCode : command.name().trim());
        location.setLocationType(locationType);
        location.setStatus(status);
        location.setMaxWeightKg(command.maxWeightKg());
        location.setMaxVolumeM3(command.maxVolumeM3());
        location.setMaxQty(command.maxQty());
        location.setCurrentWeightKg(BigDecimal.ZERO);
        location.setCurrentVolumeM3(BigDecimal.ZERO);
        location.setCurrentQty(0);
        location.setNotes(blankToEmpty(command.notes()));
        return locationRepository.save(location);
    }

    @Transactional
    public StorageLocation updateLocation(UUID locationId, UpsertLocationCommand command) {
        StorageLocation location = getLocation(locationId);
        requireWarehouseActive(location.getWarehouseId());
        StorageShelf shelf = getShelf(location.getShelfId());
        StorageRack rack = getRack(shelf.getRackId());
        StorageAisle aisle = getAisle(rack.getAisleId());
        StorageArea area = getArea(aisle.getAreaId());
        StorageZone zone = getZone(area.getZoneId());

        if (command.code() != null && !command.code().isBlank()) {
            String code = requireCode(command.code(), 32);
            if (locationRepository.existsByShelfIdAndCodeIgnoreCaseAndIdNotAndDeletedAtIsNull(
                    location.getShelfId(), code, locationId)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Location code already exists on this shelf");
            }
            location.setCode(code);
            String fullCode = zone.getCode() + "-" + area.getCode() + "-" + aisle.getCode() + "-"
                    + rack.getCode() + "-" + shelf.getCode() + "-" + code;
            if (!fullCode.equalsIgnoreCase(location.getFullCode())
                    && locationRepository.existsByWarehouseIdAndFullCodeIgnoreCaseAndDeletedAtIsNull(
                    location.getWarehouseId(), fullCode)) {
                throw new ApplicationException(ErrorCode.CONFLICT, "Full location code already exists");
            }
            location.setFullCode(fullCode);
        }
        if (command.name() != null) {
            location.setName(command.name().isBlank() ? location.getFullCode() : command.name().trim());
        }
        if (command.locationType() != null) {
            ZoneOpsRules.validateLocationInZone(zone.getZoneType(), command.locationType());
            location.setLocationType(command.locationType());
        }
        if (command.status() != null) {
            location.setStatus(command.status());
        }
        validateNonNegative(command.maxWeightKg(), "maxWeightKg");
        validateNonNegative(command.maxVolumeM3(), "maxVolumeM3");
        validateNonNegativeQty(command.maxQty());
        location.setMaxWeightKg(command.maxWeightKg());
        location.setMaxVolumeM3(command.maxVolumeM3());
        location.setMaxQty(command.maxQty());
        assertOccupancyWithinCaps(location);
        if (command.notes() != null) {
            location.setNotes(blankToEmpty(command.notes()));
        }
        if (location.getBarcode() == null || location.getBarcode().isBlank()) {
            location.setBarcode(nextBarcode());
        }
        return locationRepository.save(location);
    }

    @Transactional
    public StorageLocation adjustOccupancy(UUID locationId, AdjustOccupancyCommand command) {
        StorageLocation location = getLocation(locationId);
        requireWarehouseActive(location.getWarehouseId());
        ZoneOpsRules.validateOccupancyAllowed(location);

        BigDecimal weight = command.weightKg() == null ? BigDecimal.ZERO : command.weightKg();
        BigDecimal volume = command.volumeM3() == null ? BigDecimal.ZERO : command.volumeM3();
        int qty = command.qty() == null ? 0 : command.qty();

        if (command.absolute()) {
            validateNonNegative(weight, "weightKg");
            validateNonNegative(volume, "volumeM3");
            if (qty < 0) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qty must be >= 0");
            }
            location.setCurrentWeightKg(weight);
            location.setCurrentVolumeM3(volume);
            location.setCurrentQty(qty);
        } else {
            BigDecimal nextWeight = nullToZero(location.getCurrentWeightKg()).add(weight);
            BigDecimal nextVolume = nullToZero(location.getCurrentVolumeM3()).add(volume);
            int nextQty = (location.getCurrentQty() == null ? 0 : location.getCurrentQty()) + qty;
            if (nextWeight.compareTo(BigDecimal.ZERO) < 0
                    || nextVolume.compareTo(BigDecimal.ZERO) < 0
                    || nextQty < 0) {
                throw new ApplicationException(
                        ErrorCode.VALIDATION_FAILED,
                        "Occupancy cannot go below zero"
                );
            }
            location.setCurrentWeightKg(nextWeight);
            location.setCurrentVolumeM3(nextVolume);
            location.setCurrentQty(nextQty);
        }
        assertOccupancyWithinCaps(location);
        return locationRepository.save(location);
    }

    /**
     * Absolute occupancy refresh driven by stock balances.
     * Allowed on HOLD locations (damaged/quarantine workflow) but not INACTIVE/BLOCKED.
     */
    @Transactional
    public StorageLocation syncOccupancyFromStock(
            UUID locationId,
            BigDecimal weightKg,
            BigDecimal volumeM3,
            int qty
    ) {
        StorageLocation location = getLocation(locationId);
        requireWarehouseActive(location.getWarehouseId());
        LocationStatus status = location.getStatus();
        if (status == LocationStatus.INACTIVE || status == LocationStatus.BLOCKED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Cannot sync occupancy on " + status + " location"
            );
        }
        validateNonNegative(weightKg, "weightKg");
        validateNonNegative(volumeM3, "volumeM3");
        if (qty < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "qty must be >= 0");
        }
        location.setCurrentWeightKg(weightKg == null ? BigDecimal.ZERO : weightKg);
        location.setCurrentVolumeM3(volumeM3 == null ? BigDecimal.ZERO : volumeM3);
        location.setCurrentQty(qty);
        // Soft cap: do not fail stock ledger postings on capacity overflow; still store values.
        return locationRepository.save(location);
    }

    @Transactional
    public StorageLocation holdLocation(UUID locationId) {
        StorageLocation location = getLocation(locationId);
        requireWarehouseActive(location.getWarehouseId());
        if (!ZoneOpsRules.isSpecialWorkflowType(location.getLocationType())
                && location.getLocationType() != LocationType.STAGING) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "HOLD is for damaged, quarantine, transit, or staging locations"
            );
        }
        location.setStatus(LocationStatus.HOLD);
        return locationRepository.save(location);
    }

    @Transactional
    public StorageLocation releaseLocation(UUID locationId) {
        StorageLocation location = getLocation(locationId);
        requireWarehouseActive(location.getWarehouseId());
        if (location.getStatus() != LocationStatus.HOLD && location.getStatus() != LocationStatus.BLOCKED) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Only HOLD or BLOCKED locations can be released"
            );
        }
        location.setStatus(LocationStatus.ACTIVE);
        return locationRepository.save(location);
    }

    @Transactional
    public StorageZone updateZoneMap(UUID zoneId, BigDecimal mapX, BigDecimal mapY, BigDecimal mapW, BigDecimal mapH) {
        StorageZone zone = getZone(zoneId);
        requireWarehouseActive(zone.getWarehouseId());
        validateMapRect(mapX, mapY, mapW, mapH);
        zone.setMapX(mapX);
        zone.setMapY(mapY);
        zone.setMapW(mapW);
        zone.setMapH(mapH);
        return zoneRepository.save(zone);
    }

    @Transactional
    public void softDeleteLocation(UUID locationId) {
        StorageLocation location = getLocation(locationId);
        requireWarehouseActive(location.getWarehouseId());
        location.setStatus(LocationStatus.INACTIVE);
        location.setDeletedAt(Instant.now());
        locationRepository.save(location);
    }

    private void requireWarehouse(UUID warehouseId) {
        warehouseService.get(warehouseId);
    }

    private void requireWarehouseActive(UUID warehouseId) {
        warehouseService.requireActive(warehouseId);
    }

    private static List<CapacityAlert> buildCapacityAlerts(
            BigDecimal warehouseCapacity,
            BigDecimal configuredUtilizationPct,
            BigDecimal liveUtilizationPct,
            long locationCount,
            long withVolume,
            long withWeight,
            long withQty
    ) {
        List<CapacityAlert> alerts = new ArrayList<>();
        if (warehouseCapacity == null || warehouseCapacity.compareTo(BigDecimal.ZERO) <= 0) {
            alerts.add(new CapacityAlert(
                    "INFO",
                    "WAREHOUSE_CAPACITY_UNSET",
                    "Warehouse storage capacity (m³) is not set — utilization cannot be calculated."
            ));
        } else {
            addUtilizationAlert(alerts, liveUtilizationPct, "LIVE_VOLUME", "Live occupancy");
            addUtilizationAlert(alerts, configuredUtilizationPct, "CONFIGURED_VOLUME", "Configured location volume");
        }

        if (locationCount > 0 && withVolume == 0) {
            alerts.add(new CapacityAlert(
                    "WARN",
                    "LOCATION_VOLUME_CAPS_MISSING",
                    "No locations have a volume capacity set."
            ));
        } else if (locationCount > 0 && withVolume < locationCount) {
            alerts.add(new CapacityAlert(
                    "INFO",
                    "LOCATION_VOLUME_CAPS_PARTIAL",
                    (locationCount - withVolume) + " of " + locationCount
                            + " locations lack a volume capacity."
            ));
        }

        if (locationCount > 0 && withWeight == 0) {
            alerts.add(new CapacityAlert(
                    "INFO",
                    "LOCATION_WEIGHT_CAPS_MISSING",
                    "No locations have a weight capacity set."
            ));
        }
        if (locationCount > 0 && withQty == 0) {
            alerts.add(new CapacityAlert(
                    "INFO",
                    "LOCATION_QTY_CAPS_MISSING",
                    "No locations have a quantity capacity set."
            ));
        }
        return List.copyOf(alerts);
    }

    private static void addUtilizationAlert(
            List<CapacityAlert> alerts,
            BigDecimal utilizationPct,
            String prefix,
            String label
    ) {
        if (utilizationPct == null) {
            return;
        }
        if (utilizationPct.compareTo(BigDecimal.valueOf(100)) >= 0) {
            alerts.add(new CapacityAlert(
                    "CRITICAL",
                    prefix + "_OVER_CAPACITY",
                    label + " meets or exceeds warehouse capacity ("
                            + utilizationPct.toPlainString() + "%)."
            ));
        } else if (utilizationPct.compareTo(BigDecimal.valueOf(80)) >= 0) {
            alerts.add(new CapacityAlert(
                    "WARN",
                    prefix + "_NEAR_CAPACITY",
                    label + " is at " + utilizationPct.toPlainString()
                            + "% of warehouse capacity."
            ));
        }
    }

    private static BigDecimal utilizationPct(BigDecimal used, BigDecimal capacity) {
        if (capacity == null || capacity.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        return nullToZero(used)
                .multiply(BigDecimal.valueOf(100))
                .divide(capacity, 1, RoundingMode.HALF_UP);
    }

    private static void assertOccupancyWithinCaps(StorageLocation location) {
        if (location.getMaxWeightKg() != null
                && nullToZero(location.getCurrentWeightKg()).compareTo(location.getMaxWeightKg()) > 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Occupancy weight exceeds maxWeightKg"
            );
        }
        if (location.getMaxVolumeM3() != null
                && nullToZero(location.getCurrentVolumeM3()).compareTo(location.getMaxVolumeM3()) > 0) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Occupancy volume exceeds maxVolumeM3"
            );
        }
        if (location.getMaxQty() != null
                && (location.getCurrentQty() == null ? 0 : location.getCurrentQty()) > location.getMaxQty()) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Occupancy qty exceeds maxQty"
            );
        }
    }

    private static void applyMap(StorageZone zone, UpsertZoneCommand command, boolean creating) {
        if (command.mapX() != null || command.mapY() != null || command.mapW() != null || command.mapH() != null) {
            BigDecimal x = command.mapX() != null ? command.mapX() : zone.getMapX();
            BigDecimal y = command.mapY() != null ? command.mapY() : zone.getMapY();
            BigDecimal w = command.mapW() != null ? command.mapW() : zone.getMapW();
            BigDecimal h = command.mapH() != null ? command.mapH() : zone.getMapH();
            if (x != null && y != null && w != null && h != null) {
                validateMapRect(x, y, w, h);
                zone.setMapX(x);
                zone.setMapY(y);
                zone.setMapW(w);
                zone.setMapH(h);
                return;
            }
        }
        if (creating && zone.getMapX() == null) {
            BigDecimal[] defaults = defaultMapRect(zone.getZoneType());
            zone.setMapX(defaults[0]);
            zone.setMapY(defaults[1]);
            zone.setMapW(defaults[2]);
            zone.setMapH(defaults[3]);
        }
    }

    private static BigDecimal[] resolveMapRect(StorageZone zone) {
        if (zone.getMapX() != null && zone.getMapY() != null && zone.getMapW() != null && zone.getMapH() != null) {
            return new BigDecimal[]{zone.getMapX(), zone.getMapY(), zone.getMapW(), zone.getMapH()};
        }
        return defaultMapRect(zone.getZoneType());
    }

    private static BigDecimal[] defaultMapRect(ZoneType type) {
        return switch (type == null ? ZoneType.STORAGE : type) {
            case RECEIVING -> rect(2, 8, 28, 34);
            case STAGING -> rect(2, 46, 28, 18);
            case RETURNS -> rect(2, 68, 28, 16);
            case STORAGE -> rect(34, 10, 32, 48);
            case PICKING -> rect(34, 62, 32, 22);
            case PACKING -> rect(70, 8, 28, 28);
            case SHIPPING -> rect(70, 40, 28, 28);
            case COLD -> rect(70, 72, 13, 12);
            case HAZMAT -> rect(85, 72, 13, 12);
            case DAMAGED -> rect(70, 86, 13, 10);
            case QUARANTINE -> rect(85, 86, 13, 10);
            case TRANSIT -> rect(34, 2, 32, 6);
            case OTHER -> rect(34, 86, 32, 10);
        };
    }

    private static BigDecimal[] rect(double x, double y, double w, double h) {
        return new BigDecimal[]{
                BigDecimal.valueOf(x),
                BigDecimal.valueOf(y),
                BigDecimal.valueOf(w),
                BigDecimal.valueOf(h)
        };
    }

    private static void validateMapRect(BigDecimal x, BigDecimal y, BigDecimal w, BigDecimal h) {
        if (x == null || y == null || w == null || h == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Map coordinates are required");
        }
        if (x.compareTo(BigDecimal.ZERO) < 0 || y.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Map x/y must be >= 0");
        }
        if (w.compareTo(BigDecimal.ZERO) <= 0 || h.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Map w/h must be > 0");
        }
    }

    private static BigDecimal nullToZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static long toLong(Object[] row, int index) {
        if (row == null || index >= row.length || row[index] == null) {
            return 0L;
        }
        if (row[index] instanceof Number number) {
            return number.longValue();
        }
        return Long.parseLong(row[index].toString());
    }

    private static BigDecimal toDecimal(Object[] row, int index) {
        if (row == null || index >= row.length || row[index] == null) {
            return BigDecimal.ZERO;
        }
        if (row[index] instanceof BigDecimal decimal) {
            return decimal;
        }
        if (row[index] instanceof Number number) {
            return BigDecimal.valueOf(number.doubleValue());
        }
        return new BigDecimal(row[index].toString());
    }

    private static void validateNonNegativeQty(Integer value) {
        if (value != null && value < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "maxQty must be >= 0");
        }
    }

    private String nextBarcode() {
        long next = locationRepository.findMaxBarcodeSequence() + 1;
        String candidate = String.format(Locale.ROOT, "LOC-%05d", next);
        while (locationRepository.existsByBarcodeIgnoreCaseAndDeletedAtIsNull(candidate)) {
            next++;
            candidate = String.format(Locale.ROOT, "LOC-%05d", next);
        }
        return candidate;
    }

    /** Next code like Z01, R01, S01, B01 from existing sibling codes with the same prefix. */
    private static String nextSequentialCode(String prefix, List<String> existingCodes) {
        int max = 0;
        String upperPrefix = prefix.toUpperCase(Locale.ROOT);
        for (String existing : existingCodes) {
            if (existing == null) {
                continue;
            }
            String code = existing.trim().toUpperCase(Locale.ROOT);
            if (code.startsWith(upperPrefix)) {
                String rest = code.substring(upperPrefix.length());
                if (rest.matches("\\d+")) {
                    max = Math.max(max, Integer.parseInt(rest));
                }
            }
        }
        return String.format(Locale.ROOT, "%s%02d", upperPrefix, max + 1);
    }

    private static String requireCode(String code, int maxLen) {
        if (code == null || code.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Code is required");
        }
        String normalized = code.trim().toUpperCase(Locale.ROOT).replace(' ', '-');
        if (normalized.length() > maxLen || !normalized.matches("[A-Z0-9._\\-]+")) {
            throw new ApplicationException(
                    ErrorCode.VALIDATION_FAILED,
                    "Code must be letters, digits, dot, underscore or hyphen (max " + maxLen + ")"
            );
        }
        return normalized;
    }

    private static String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Name is required");
        }
        return name.trim();
    }

    private static void validateNonNegative(BigDecimal value, String field) {
        if (value != null && value.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " must be >= 0");
        }
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}
