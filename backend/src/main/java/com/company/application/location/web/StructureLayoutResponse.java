package com.company.application.location.web;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import com.company.application.location.LocationCommands.LayoutAisle;
import com.company.application.location.LocationCommands.LayoutArea;
import com.company.application.location.LocationCommands.LayoutRack;
import com.company.application.location.LocationCommands.LayoutZone;
import com.company.application.location.LocationCommands.StructureLayout;
import com.company.application.location.ZoneType;

public record StructureLayoutResponse(
        UUID warehouseId,
        List<ZoneNode> zones
) {
    public static StructureLayoutResponse from(StructureLayout layout) {
        return new StructureLayoutResponse(
                layout.warehouseId(),
                layout.zones().stream().map(ZoneNode::from).toList()
        );
    }

    public record ZoneNode(
            UUID id,
            String code,
            String name,
            ZoneType zoneType,
            boolean active,
            BigDecimal mapX,
            BigDecimal mapY,
            BigDecimal mapW,
            BigDecimal mapH,
            long areaCount,
            long aisleCount,
            long rackCount,
            long shelfCount,
            long locationCount,
            List<AreaNode> areas
    ) {
        static ZoneNode from(LayoutZone z) {
            return new ZoneNode(
                    z.id(), z.code(), z.name(), z.zoneType(), z.active(),
                    z.mapX(), z.mapY(), z.mapW(), z.mapH(),
                    z.areaCount(), z.aisleCount(), z.rackCount(), z.shelfCount(), z.locationCount(),
                    z.areas().stream().map(AreaNode::from).toList()
            );
        }
    }

    public record AreaNode(
            UUID id,
            String code,
            String name,
            boolean active,
            long aisleCount,
            long rackCount,
            long shelfCount,
            long locationCount,
            List<AisleNode> aisles
    ) {
        static AreaNode from(LayoutArea a) {
            return new AreaNode(
                    a.id(), a.code(), a.name(), a.active(),
                    a.aisleCount(), a.rackCount(), a.shelfCount(), a.locationCount(),
                    a.aisles().stream().map(AisleNode::from).toList()
            );
        }
    }

    public record AisleNode(
            UUID id,
            String code,
            String name,
            boolean active,
            long rackCount,
            long shelfCount,
            long locationCount,
            List<RackNode> racks
    ) {
        static AisleNode from(LayoutAisle a) {
            return new AisleNode(
                    a.id(), a.code(), a.name(), a.active(),
                    a.rackCount(), a.shelfCount(), a.locationCount(),
                    a.racks().stream().map(RackNode::from).toList()
            );
        }
    }

    public record RackNode(
            UUID id,
            String code,
            String name,
            boolean active,
            long shelfCount,
            long locationCount
    ) {
        static RackNode from(LayoutRack r) {
            return new RackNode(r.id(), r.code(), r.name(), r.active(), r.shelfCount(), r.locationCount());
        }
    }
}
