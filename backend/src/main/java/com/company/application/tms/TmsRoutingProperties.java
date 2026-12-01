package com.company.application.tms;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.tms.routing")
public class TmsRoutingProperties {

    /** OSRM base URL. Empty disables remote routing. */
    private String osrmBaseUrl = "https://router.project-osrm.org";

    /** Multiplier applied to haversine when OSRM is unavailable. */
    private double roadFactor = 1.3;

    /** Connect/read timeout for OSRM calls (ms). */
    private long timeoutMs = 2500;

    public String getOsrmBaseUrl() {
        return osrmBaseUrl;
    }

    public void setOsrmBaseUrl(String osrmBaseUrl) {
        this.osrmBaseUrl = osrmBaseUrl;
    }

    public double getRoadFactor() {
        return roadFactor;
    }

    public void setRoadFactor(double roadFactor) {
        this.roadFactor = roadFactor;
    }

    public long getTimeoutMs() {
        return timeoutMs;
    }

    public void setTimeoutMs(long timeoutMs) {
        this.timeoutMs = timeoutMs;
    }
}
