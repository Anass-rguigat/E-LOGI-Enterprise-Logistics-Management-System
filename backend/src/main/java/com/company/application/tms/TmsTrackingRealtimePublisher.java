package com.company.application.tms;

import java.util.Map;
import java.util.UUID;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

@Component
public class TmsTrackingRealtimePublisher {

    private final SimpMessagingTemplate messagingTemplate;

    public TmsTrackingRealtimePublisher(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void publishVehiclePosition(UUID organisationId, Map<String, Object> payload) {
        if (organisationId == null || messagingTemplate == null) return;
        Object body = payload;
        messagingTemplate.convertAndSend("/topic/org." + organisationId + ".vehicles", body);
    }

    public void publishTripEvent(UUID organisationId, UUID tripId, Map<String, Object> payload) {
        if (organisationId == null || tripId == null || messagingTemplate == null) return;
        Object body = payload;
        messagingTemplate.convertAndSend(
                "/topic/org." + organisationId + ".trips." + tripId, body);
    }

    public void publishPublicTrack(String tokenPrefix, Map<String, Object> payload) {
        if (tokenPrefix == null || tokenPrefix.isBlank() || messagingTemplate == null) return;
        Object body = payload;
        messagingTemplate.convertAndSend("/topic/public.track." + tokenPrefix, body);
    }
}
