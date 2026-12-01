package com.company.application.tms;

import java.math.BigDecimal;

import org.springframework.stereotype.Service;

@Service
public class TmsGeoService {

    private static final double EARTH_RADIUS_KM = 6371.0;
    private static final double DEFAULT_SPEED_KMH = 50.0;

    public double haversineKm(BigDecimal lat1, BigDecimal lon1, BigDecimal lat2, BigDecimal lon2) {
        if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) {
            return 0.0;
        }
        double p1 = Math.toRadians(lat1.doubleValue());
        double p2 = Math.toRadians(lat2.doubleValue());
        double dLat = Math.toRadians(lat2.doubleValue() - lat1.doubleValue());
        double dLon = Math.toRadians(lon2.doubleValue() - lon1.doubleValue());
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS_KM * c;
    }

    public int etaMinutes(double distanceKm, BigDecimal avgSpeedKmh) {
        double speed = avgSpeedKmh == null ? DEFAULT_SPEED_KMH : avgSpeedKmh.doubleValue();
        if (speed <= 0) {
            speed = DEFAULT_SPEED_KMH;
        }
        if (distanceKm <= 0) {
            return 0;
        }
        return (int) Math.ceil((distanceKm / speed) * 60.0);
    }
}