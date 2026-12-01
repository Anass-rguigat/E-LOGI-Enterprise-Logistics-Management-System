package com.company.application.tms;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class TmsRoutingService {

    private static final Logger log = LoggerFactory.getLogger(TmsRoutingService.class);

    private final TmsGeoService geoService;
    private final TmsRoutingProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public TmsRoutingService(
            TmsGeoService geoService,
            TmsRoutingProperties properties,
            ObjectMapper objectMapper
    ) {
        this.geoService = geoService;
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.max(500, properties.getTimeoutMs())))
                .build();
    }

    public record LatLng(BigDecimal lat, BigDecimal lon) {
        boolean valid() {
            return lat != null && lon != null;
        }
    }

    public record RoadRoute(
            List<LatLng> points,
            BigDecimal distanceKm,
            Integer durationMinutes,
            boolean fromRoadNetwork
    ) {
    }

    /** Road distance along an ordered path. Falls back to haversine × roadFactor. */
    public double routeDistanceKm(List<LatLng> points) {
        if (points == null || points.size() < 2) {
            return 0.0;
        }
        Double osrm = osrmRouteKm(points);
        if (osrm != null) {
            return osrm;
        }
        return fallbackPathKm(points);
    }

    /** Full road geometry for planned-vs-actual map visualization. */
    public RoadRoute routeGeometry(List<LatLng> waypoints) {
        List<LatLng> clean = waypoints == null ? List.of() : waypoints.stream()
                .filter(p -> p != null && p.valid())
                .toList();
        if (clean.size() < 2) {
            return new RoadRoute(clean, BigDecimal.ZERO, 0, false);
        }
        RoadRoute osrm = osrmRouteGeometry(clean);
        if (osrm != null && osrm.points().size() >= 2) {
            return osrm;
        }
        double km = fallbackPathKm(clean);
        int minutes = km <= 0 ? 0 : (int) Math.ceil((km / 50.0) * 60.0);
        return new RoadRoute(
                clean,
                BigDecimal.valueOf(km).setScale(3, RoundingMode.HALF_UP),
                minutes,
                false
        );
    }

    /**
     * Optimize mid-stop order. {@code points} is origin + mids + destination.
     * Returns new order of mid indices (0 .. midCount-1).
     */
    public List<Integer> optimizeMidIndices(List<LatLng> points) {
        if (points == null || points.size() <= 3) {
            int midCount = points == null ? 0 : Math.max(0, points.size() - 2);
            List<Integer> identity = new ArrayList<>();
            for (int i = 0; i < midCount; i++) {
                identity.add(i);
            }
            return identity;
        }
        int midCount = points.size() - 2;
        double[][] dist = distanceMatrix(points);
        List<Integer> order = nearestNeighborOrder(dist, midCount);
        return twoOpt(order, dist, midCount);
    }

    private Double osrmRouteKm(List<LatLng> points) {
        String base = properties.getOsrmBaseUrl();
        if (base == null || base.isBlank()) {
            return null;
        }
        String url = trimSlash(base) + "/route/v1/driving/" + coords(points) + "?overview=false";
        try {
            JsonNode root = getJson(url);
            if (root == null || !"Ok".equalsIgnoreCase(root.path("code").asString(""))) {
                return null;
            }
            JsonNode routes = root.path("routes");
            if (!routes.isArray() || routes.isEmpty()) {
                return null;
            }
            double meters = routes.get(0).path("distance").asDouble(-1);
            if (meters < 0) {
                return null;
            }
            return meters / 1000.0;
        } catch (Exception ex) {
            log.debug("OSRM route failed: {}", ex.toString());
            return null;
        }
    }

    private RoadRoute osrmRouteGeometry(List<LatLng> points) {
        String base = properties.getOsrmBaseUrl();
        if (base == null || base.isBlank()) {
            return null;
        }
        String url = trimSlash(base) + "/route/v1/driving/" + coords(points)
                + "?overview=full&geometries=geojson";
        try {
            JsonNode root = getJson(url);
            if (root == null || !"Ok".equalsIgnoreCase(root.path("code").asString(""))) {
                return null;
            }
            JsonNode route = root.path("routes").path(0);
            if (route.isMissingNode()) {
                return null;
            }
            List<LatLng> geometry = new ArrayList<>();
            for (JsonNode c : route.path("geometry").path("coordinates")) {
                geometry.add(new LatLng(
                        BigDecimal.valueOf(c.path(1).asDouble()).setScale(6, RoundingMode.HALF_UP),
                        BigDecimal.valueOf(c.path(0).asDouble()).setScale(6, RoundingMode.HALF_UP)
                ));
            }
            if (geometry.size() < 2) {
                return null;
            }
            double meters = route.path("distance").asDouble(0);
            double seconds = route.path("duration").asDouble(0);
            return new RoadRoute(
                    geometry,
                    BigDecimal.valueOf(meters / 1000.0).setScale(3, RoundingMode.HALF_UP),
                    (int) Math.ceil(seconds / 60.0),
                    true
            );
        } catch (Exception ex) {
            log.debug("OSRM geometry failed: {}", ex.toString());
            return null;
        }
    }

    private JsonNode getJson(String url) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofMillis(Math.max(500, properties.getTimeoutMs())))
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            log.debug("OSRM HTTP {}", response.statusCode());
            return null;
        }
        return objectMapper.readTree(response.body());
    }

    private static String coords(List<LatLng> points) {
        StringBuilder sb = new StringBuilder();
        for (LatLng p : points) {
            if (sb.length() > 0) {
                sb.append(';');
            }
            sb.append(p.lon().doubleValue()).append(',').append(p.lat().doubleValue());
        }
        return sb.toString();
    }

    private double fallbackPathKm(List<LatLng> points) {
        double total = 0;
        for (int i = 1; i < points.size(); i++) {
            LatLng a = points.get(i - 1);
            LatLng b = points.get(i);
            total += geoService.haversineKm(a.lat(), a.lon(), b.lat(), b.lon());
        }
        double factor = properties.getRoadFactor() <= 0 ? 1.3 : properties.getRoadFactor();
        return total * factor;
    }

    private double[][] distanceMatrix(List<LatLng> points) {
        int n = points.size();
        double[][] m = new double[n][n];
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < n; j++) {
                if (i == j) {
                    m[i][j] = 0;
                } else {
                    LatLng a = points.get(i);
                    LatLng b = points.get(j);
                    m[i][j] = geoService.haversineKm(a.lat(), a.lon(), b.lat(), b.lon());
                }
            }
        }
        return m;
    }

    private List<Integer> nearestNeighborOrder(double[][] dist, int midCount) {
        boolean[] used = new boolean[midCount];
        List<Integer> order = new ArrayList<>();
        int currentFull = 0;
        for (int step = 0; step < midCount; step++) {
            int best = -1;
            double bestD = Double.MAX_VALUE;
            for (int i = 0; i < midCount; i++) {
                if (used[i]) {
                    continue;
                }
                double d = dist[currentFull][i + 1];
                if (d < bestD) {
                    bestD = d;
                    best = i;
                }
            }
            used[best] = true;
            order.add(best);
            currentFull = best + 1;
        }
        return order;
    }

    private List<Integer> twoOpt(List<Integer> order, double[][] dist, int midCount) {
        if (order.size() < 2) {
            return order;
        }
        int[] arr = order.stream().mapToInt(Integer::intValue).toArray();
        boolean improved = true;
        while (improved) {
            improved = false;
            for (int i = 0; i < arr.length - 1; i++) {
                for (int k = i + 1; k < arr.length; k++) {
                    double before = pathCost(arr, dist, midCount);
                    reverse(arr, i, k);
                    double after = pathCost(arr, dist, midCount);
                    if (after + 1e-9 < before) {
                        improved = true;
                    } else {
                        reverse(arr, i, k);
                    }
                }
            }
        }
        return Arrays.stream(arr).boxed().toList();
    }

    private double pathCost(int[] midOrder, double[][] dist, int midCount) {
        int destFull = midCount + 1;
        double cost = 0;
        int prev = 0;
        for (int midIdx : midOrder) {
            int cur = midIdx + 1;
            cost += dist[prev][cur];
            prev = cur;
        }
        cost += dist[prev][destFull];
        return cost;
    }

    private static void reverse(int[] arr, int i, int k) {
        while (i < k) {
            int tmp = arr[i];
            arr[i] = arr[k];
            arr[k] = tmp;
            i++;
            k--;
        }
    }

    private static String trimSlash(String base) {
        if (base.endsWith("/")) {
            return base.substring(0, base.length() - 1);
        }
        return base;
    }
}
