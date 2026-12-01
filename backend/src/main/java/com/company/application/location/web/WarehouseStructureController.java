package com.company.application.location.web;

import java.util.List;
import java.util.UUID;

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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.authorization.Permissions;
import com.company.application.location.LocationCommands.AdjustOccupancyCommand;
import com.company.application.location.LocationCommands.UpsertAisleCommand;
import com.company.application.location.LocationCommands.UpsertAreaCommand;
import com.company.application.location.LocationCommands.UpsertLocationCommand;
import com.company.application.location.LocationCommands.UpsertRackCommand;
import com.company.application.location.LocationCommands.UpsertShelfCommand;
import com.company.application.location.LocationCommands.UpsertZoneCommand;
import com.company.application.location.WarehouseStructureService;

@RestController
@RequestMapping("/api/v1")
public class WarehouseStructureController {

    private final WarehouseStructureService structureService;

    public WarehouseStructureController(WarehouseStructureService structureService) {
        this.structureService = structureService;
    }

    @GetMapping("/warehouses/{warehouseId}/structure/summary")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public StructureSummaryResponse summary(@PathVariable UUID warehouseId) {
        return StructureSummaryResponse.from(structureService.summary(warehouseId));
    }

    @GetMapping("/warehouses/{warehouseId}/structure/capacity")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public CapacitySummaryResponse capacity(@PathVariable UUID warehouseId) {
        return CapacitySummaryResponse.from(structureService.capacity(warehouseId));
    }

    @GetMapping("/warehouses/{warehouseId}/structure/layout")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public StructureLayoutResponse layout(@PathVariable UUID warehouseId) {
        return StructureLayoutResponse.from(structureService.layout(warehouseId));
    }

    // ── Zones ──────────────────────────────────────────────────────────────

    @GetMapping("/warehouses/{warehouseId}/zones")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<ZoneResponse> listZones(@PathVariable UUID warehouseId) {
        return structureService.listZones(warehouseId).stream().map(ZoneResponse::from).toList();
    }

    @GetMapping("/zones/{zoneId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public ZoneResponse getZone(@PathVariable UUID zoneId) {
        return ZoneResponse.from(structureService.getZone(zoneId));
    }

    @PostMapping("/warehouses/{warehouseId}/zones")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public ZoneResponse createZone(
            @PathVariable UUID warehouseId,
            @Valid @RequestBody ZoneRequest request
    ) {
        return ZoneResponse.from(structureService.createZone(warehouseId, toZone(request)));
    }

    @PutMapping("/zones/{zoneId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public ZoneResponse updateZone(
            @PathVariable UUID zoneId,
            @Valid @RequestBody ZoneRequest request
    ) {
        return ZoneResponse.from(structureService.updateZone(zoneId, toZone(request)));
    }

    @DeleteMapping("/zones/{zoneId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public void deleteZone(@PathVariable UUID zoneId) {
        structureService.softDeleteZone(zoneId);
    }

    // ── Storage areas ──────────────────────────────────────────────────────

    @GetMapping("/zones/{zoneId}/areas")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<AreaResponse> listAreas(@PathVariable UUID zoneId) {
        return structureService.listAreas(zoneId).stream().map(AreaResponse::from).toList();
    }

    @GetMapping("/areas/{areaId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public AreaResponse getArea(@PathVariable UUID areaId) {
        return AreaResponse.from(structureService.getArea(areaId));
    }

    @PostMapping("/zones/{zoneId}/areas")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public AreaResponse createArea(
            @PathVariable UUID zoneId,
            @Valid @RequestBody AreaRequest request
    ) {
        return AreaResponse.from(structureService.createArea(zoneId, toArea(request)));
    }

    @PutMapping("/areas/{areaId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public AreaResponse updateArea(
            @PathVariable UUID areaId,
            @Valid @RequestBody AreaRequest request
    ) {
        return AreaResponse.from(structureService.updateArea(areaId, toArea(request)));
    }

    @DeleteMapping("/areas/{areaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public void deleteArea(@PathVariable UUID areaId) {
        structureService.softDeleteArea(areaId);
    }

    // ── Aisles ─────────────────────────────────────────────────────────────

    @GetMapping("/areas/{areaId}/aisles")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<AisleResponse> listAisles(@PathVariable UUID areaId) {
        return structureService.listAisles(areaId).stream().map(AisleResponse::from).toList();
    }

    @GetMapping("/aisles/{aisleId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public AisleResponse getAisle(@PathVariable UUID aisleId) {
        return AisleResponse.from(structureService.getAisle(aisleId));
    }

    @PostMapping("/areas/{areaId}/aisles")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public AisleResponse createAisle(
            @PathVariable UUID areaId,
            @Valid @RequestBody AisleRequest request
    ) {
        return AisleResponse.from(structureService.createAisle(areaId, toAisle(request)));
    }

    @PutMapping("/aisles/{aisleId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public AisleResponse updateAisle(
            @PathVariable UUID aisleId,
            @Valid @RequestBody AisleRequest request
    ) {
        return AisleResponse.from(structureService.updateAisle(aisleId, toAisle(request)));
    }

    @DeleteMapping("/aisles/{aisleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public void deleteAisle(@PathVariable UUID aisleId) {
        structureService.softDeleteAisle(aisleId);
    }

    // ── Racks ──────────────────────────────────────────────────────────────

    @GetMapping("/zones/{zoneId}/racks")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<RackResponse> listRacksByZone(@PathVariable UUID zoneId) {
        return structureService.listRacksByZone(zoneId).stream().map(RackResponse::from).toList();
    }

    @GetMapping("/areas/{areaId}/racks")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<RackResponse> listRacksByArea(@PathVariable UUID areaId) {
        return structureService.listRacksByArea(areaId).stream().map(RackResponse::from).toList();
    }

    @GetMapping("/aisles/{aisleId}/racks")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<RackResponse> listRacksByAisle(@PathVariable UUID aisleId) {
        return structureService.listRacksByAisle(aisleId).stream().map(RackResponse::from).toList();
    }

    @GetMapping("/racks/{rackId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public RackResponse getRack(@PathVariable UUID rackId) {
        return RackResponse.from(structureService.getRack(rackId));
    }

    @PostMapping("/aisles/{aisleId}/racks")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public RackResponse createRack(
            @PathVariable UUID aisleId,
            @Valid @RequestBody RackRequest request
    ) {
        return RackResponse.from(structureService.createRack(aisleId, toRack(request)));
    }

    @PutMapping("/racks/{rackId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public RackResponse updateRack(
            @PathVariable UUID rackId,
            @Valid @RequestBody RackRequest request
    ) {
        return RackResponse.from(structureService.updateRack(rackId, toRack(request)));
    }

    @DeleteMapping("/racks/{rackId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public void deleteRack(@PathVariable UUID rackId) {
        structureService.softDeleteRack(rackId);
    }

    // ── Shelves ────────────────────────────────────────────────────────────

    @GetMapping("/racks/{rackId}/shelves")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<ShelfResponse> listShelves(@PathVariable UUID rackId) {
        return structureService.listShelves(rackId).stream().map(ShelfResponse::from).toList();
    }

    @GetMapping("/shelves/{shelfId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public ShelfResponse getShelf(@PathVariable UUID shelfId) {
        return ShelfResponse.from(structureService.getShelf(shelfId));
    }

    @PostMapping("/racks/{rackId}/shelves")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public ShelfResponse createShelf(
            @PathVariable UUID rackId,
            @Valid @RequestBody ShelfRequest request
    ) {
        return ShelfResponse.from(structureService.createShelf(rackId, toShelf(request)));
    }

    @PutMapping("/shelves/{shelfId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public ShelfResponse updateShelf(
            @PathVariable UUID shelfId,
            @Valid @RequestBody ShelfRequest request
    ) {
        return ShelfResponse.from(structureService.updateShelf(shelfId, toShelf(request)));
    }

    @DeleteMapping("/shelves/{shelfId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public void deleteShelf(@PathVariable UUID shelfId) {
        structureService.softDeleteShelf(shelfId);
    }

    // ── Locations ──────────────────────────────────────────────────────────

    @GetMapping("/shelves/{shelfId}/locations")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<LocationResponse> listLocationsByShelf(@PathVariable UUID shelfId) {
        return structureService.listLocationsByShelf(shelfId).stream().map(LocationResponse::from).toList();
    }

    @GetMapping("/warehouses/{warehouseId}/locations")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public List<LocationResponse> listLocationsByWarehouse(@PathVariable UUID warehouseId) {
        return structureService.listLocationsByWarehouse(warehouseId).stream()
                .map(LocationResponse::from)
                .toList();
    }

    @GetMapping("/locations/{locationId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_READ + "')")
    @Transactional(readOnly = true)
    public LocationResponse getLocation(@PathVariable UUID locationId) {
        return LocationResponse.from(structureService.getLocation(locationId));
    }

    @PostMapping("/shelves/{shelfId}/locations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public LocationResponse createLocation(
            @PathVariable UUID shelfId,
            @Valid @RequestBody LocationRequest request
    ) {
        return LocationResponse.from(structureService.createLocation(shelfId, toLocation(request)));
    }

    @PutMapping("/locations/{locationId}")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public LocationResponse updateLocation(
            @PathVariable UUID locationId,
            @Valid @RequestBody LocationRequest request
    ) {
        return LocationResponse.from(structureService.updateLocation(locationId, toLocation(request)));
    }

    @PutMapping("/locations/{locationId}/occupancy")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public LocationResponse adjustOccupancy(
            @PathVariable UUID locationId,
            @Valid @RequestBody OccupancyRequest request
    ) {
        return LocationResponse.from(structureService.adjustOccupancy(
                locationId,
                new AdjustOccupancyCommand(
                        request.weightKg(),
                        request.volumeM3(),
                        request.qty(),
                        Boolean.TRUE.equals(request.absolute())
                )
        ));
    }

    @PostMapping("/locations/{locationId}/hold")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public LocationResponse holdLocation(@PathVariable UUID locationId) {
        return LocationResponse.from(structureService.holdLocation(locationId));
    }

    @PostMapping("/locations/{locationId}/release")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public LocationResponse releaseLocation(@PathVariable UUID locationId) {
        return LocationResponse.from(structureService.releaseLocation(locationId));
    }

    @PutMapping("/zones/{zoneId}/map")
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public ZoneResponse updateZoneMap(
            @PathVariable UUID zoneId,
            @Valid @RequestBody ZoneMapRequest request
    ) {
        return ZoneResponse.from(structureService.updateZoneMap(
                zoneId, request.mapX(), request.mapY(), request.mapW(), request.mapH()
        ));
    }

    @DeleteMapping("/locations/{locationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.LOCATION_MANAGE + "')")
    public void deleteLocation(@PathVariable UUID locationId) {
        structureService.softDeleteLocation(locationId);
    }

    private static UpsertZoneCommand toZone(ZoneRequest r) {
        return new UpsertZoneCommand(
                r.code(),
                r.name(),
                r.zoneType(),
                r.active(),
                r.mapX(),
                r.mapY(),
                r.mapW(),
                r.mapH(),
                r.notes()
        );
    }

    private static UpsertAreaCommand toArea(AreaRequest r) {
        return new UpsertAreaCommand(r.code(), r.name(), r.active(), r.notes());
    }

    private static UpsertAisleCommand toAisle(AisleRequest r) {
        return new UpsertAisleCommand(r.code(), r.name(), r.active(), r.notes());
    }

    private static UpsertRackCommand toRack(RackRequest r) {
        return new UpsertRackCommand(r.code(), r.name(), r.active(), r.notes());
    }

    private static UpsertShelfCommand toShelf(ShelfRequest r) {
        return new UpsertShelfCommand(r.code(), r.name(), r.levelNo(), r.active(), r.notes());
    }

    private static UpsertLocationCommand toLocation(LocationRequest r) {
        return new UpsertLocationCommand(
                r.code(),
                r.name(),
                r.locationType(),
                r.status(),
                r.maxWeightKg(),
                r.maxVolumeM3(),
                r.maxQty(),
                r.notes()
        );
    }
}
