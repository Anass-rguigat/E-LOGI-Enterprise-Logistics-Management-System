package com.company.application.tms;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;
import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.hr.EmployeeRepository;
import com.company.application.hr.EmploymentStatus;

@Service
public class TmsIncidentService {

    private final TmsIncidentRepository incidentRepository;
    private final TmsTripEventRepository eventRepository;
    private final TmsTripService tripService;
    private final TmsShipmentService shipmentService;
    private final EmployeeRepository employeeRepository;

    public TmsIncidentService(
            TmsIncidentRepository incidentRepository,
            TmsTripEventRepository eventRepository,
            TmsTripService tripService,
            TmsShipmentService shipmentService,
            EmployeeRepository employeeRepository
    ) {
        this.incidentRepository = incidentRepository;
        this.eventRepository = eventRepository;
        this.tripService = tripService;
        this.shipmentService = shipmentService;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<TmsIncident> search(
            UUID organisationId,
            String q,
            TmsIncidentStatus status,
            TmsIncidentSeverity severity,
            TmsIncidentCategory category,
            UUID tripId,
            UUID shipmentId
    ) {
        requireOrg(organisationId);
        return incidentRepository.search(
                organisationId, normalizeQ(q), status, severity, category, tripId, shipmentId);
    }

    @Transactional(readOnly = true)
    public List<TmsIncident> listByTrip(UUID tripId) {
        tripService.get(tripId);
        return incidentRepository.findByTripIdOrderByCreatedAtDesc(tripId);
    }

    @Transactional(readOnly = true)
    public List<TmsIncident> listByShipment(UUID shipmentId) {
        shipmentService.get(shipmentId);
        return incidentRepository.findByShipmentIdOrderByCreatedAtDesc(shipmentId);
    }

    @Transactional(readOnly = true)
    public TmsIncident get(UUID id) {
        return incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));
    }

    @Transactional
    public TmsIncident create(
            UUID organisationId,
            UUID tripId,
            UUID shipmentId,
            TmsIncidentCategory category,
            TmsIncidentSeverity severity,
            String title,
            String description,
            String locationNote,
            UUID assigneeEmployeeId,
            UUID reportedByUserId
    ) {
        requireOrg(organisationId);
        if (title == null || title.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "title is required");
        }
        TmsTrip trip = null;
        if (tripId != null) {
            trip = tripService.get(tripId);
            if (!organisationId.equals(trip.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
            }
        }
        if (shipmentId != null) {
            TmsShipment shipment = shipmentService.get(shipmentId);
            if (!organisationId.equals(shipment.getOrganisationId())) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Organisation mismatch");
            }
            if (tripId == null) {
                // Prefer linking shipment's trip when known via junction — optional soft link left to client.
            }
        }
        if (assigneeEmployeeId != null) {
            requireActiveEmployee(assigneeEmployeeId);
        }
        TmsIncident incident = new TmsIncident();
        incident.setOrganisationId(organisationId);
        incident.setNumber(nextIncidentNumber());
        incident.setTripId(tripId);
        incident.setShipmentId(shipmentId);
        incident.setCategory(category == null ? TmsIncidentCategory.OTHER : category);
        incident.setSeverity(severity == null ? TmsIncidentSeverity.MEDIUM : severity);
        incident.setStatus(TmsIncidentStatus.OPEN);
        incident.setTitle(title.trim());
        incident.setDescription(blankToEmpty(description));
        incident.setLocationNote(blankToEmpty(locationNote));
        incident.setAssigneeEmployeeId(assigneeEmployeeId);
        incident.setReportedByUserId(reportedByUserId);
        TmsIncident saved = incidentRepository.save(incident);
        if (tripId != null) {
            appendTripEvent(
                    tripId,
                    "Incident " + saved.getNumber() + " reported: " + saved.getTitle(),
                    reportedByUserId,
                    Map.of("incidentId", saved.getId().toString(), "number", saved.getNumber())
            );
        }
        return saved;
    }

    @Transactional
    public TmsIncident assign(UUID id, UUID employeeId, UUID actorUserId) {
        TmsIncident incident = get(id);
        if (incident.getStatus() == TmsIncidentStatus.RESOLVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Resolved incidents cannot be assigned");
        }
        requireActiveEmployee(employeeId);
        incident.setAssigneeEmployeeId(employeeId);
        TmsIncident saved = incidentRepository.save(incident);
        if (saved.getTripId() != null) {
            appendTripEvent(
                    saved.getTripId(),
                    "Incident " + saved.getNumber() + " assigned",
                    actorUserId,
                    Map.of("incidentId", saved.getId().toString())
            );
        }
        return saved;
    }

    @Transactional
    public TmsIncident escalate(UUID id, String reason, UUID actorUserId) {
        TmsIncident incident = get(id);
        if (incident.getStatus() == TmsIncidentStatus.RESOLVED) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Resolved incidents cannot be escalated");
        }
        incident.setStatus(TmsIncidentStatus.ESCALATED);
        incident.setEscalatedAt(Instant.now());
        incident.setEscalatedByUserId(actorUserId);
        incident.setEscalateReason(blankToEmpty(reason));
        incident.setSeverity(bumpSeverity(incident.getSeverity()));
        TmsIncident saved = incidentRepository.save(incident);
        if (saved.getTripId() != null) {
            appendTripEvent(
                    saved.getTripId(),
                    "Incident " + saved.getNumber() + " escalated",
                    actorUserId,
                    Map.of("incidentId", saved.getId().toString(), "severity", saved.getSeverity().name())
            );
        }
        return saved;
    }

    @Transactional
    public TmsIncident resolve(UUID id, String resolutionNotes, UUID actorUserId) {
        TmsIncident incident = get(id);
        if (incident.getStatus() == TmsIncidentStatus.RESOLVED) {
            return incident;
        }
        incident.setStatus(TmsIncidentStatus.RESOLVED);
        incident.setResolvedAt(Instant.now());
        incident.setResolvedByUserId(actorUserId);
        incident.setResolutionNotes(blankToEmpty(resolutionNotes));
        TmsIncident saved = incidentRepository.save(incident);
        if (saved.getTripId() != null) {
            appendTripEvent(
                    saved.getTripId(),
                    "Incident " + saved.getNumber() + " resolved",
                    actorUserId,
                    Map.of("incidentId", saved.getId().toString())
            );
        }
        return saved;
    }

    private static TmsIncidentSeverity bumpSeverity(TmsIncidentSeverity current) {
        if (current == null) {
            return TmsIncidentSeverity.HIGH;
        }
        return switch (current) {
            case LOW, MEDIUM -> TmsIncidentSeverity.HIGH;
            case HIGH -> TmsIncidentSeverity.CRITICAL;
            case CRITICAL -> TmsIncidentSeverity.CRITICAL;
        };
    }

    private void appendTripEvent(UUID tripId, String message, UUID actorUserId, Map<String, String> meta) {
        TmsTripEvent event = new TmsTripEvent();
        event.setTripId(tripId);
        event.setEventType(TmsTripEventType.INCIDENT);
        event.setMessage(blankToEmpty(message));
        event.setActorUserId(actorUserId);
        event.setMetadataJson(metadataToJson(meta));
        eventRepository.save(event);
    }

    private static String metadataToJson(Map<String, String> meta) {
        if (meta == null || meta.isEmpty()) {
            return "{}";
        }
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, String> entry : meta.entrySet()) {
            if (!first) {
                sb.append(',');
            }
            first = false;
            sb.append('"').append(escapeJson(entry.getKey())).append("\":\"")
                    .append(escapeJson(entry.getValue())).append('"');
        }
        sb.append('}');
        return sb.toString();
    }

    private static String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private void requireActiveEmployee(UUID employeeId) {
        employeeRepository.findByIdAndDeletedAtIsNull(employeeId)
                .filter(e -> e.getEmploymentStatus() == EmploymentStatus.ACTIVE)
                .orElseThrow(() -> new ApplicationException(ErrorCode.VALIDATION_FAILED, "Employee must be active"));
    }

    private String nextIncidentNumber() {
        long next = incidentRepository.findMaxNumberSequence() + 1;
        return "TIN-" + String.format(Locale.ROOT, "%05d", next);
    }

    private static void requireOrg(UUID organisationId) {
        if (organisationId == null) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "organisationId is required");
        }
    }

    private static String normalizeQ(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return q.trim();
    }

    private static String blankToEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}
