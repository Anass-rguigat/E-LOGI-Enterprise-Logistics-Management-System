package com.company.application.geo;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;

/**
 * Location reference data:
 * - countries / nationalities / top-level regions: countries-states-cities (dr5hn)
 * - cities: CSC cities under the selected region (+ child provinces), merged with countriesnow
 * - postal codes: GeoNames postal dump + Photon/Nominatim fallback
 * - timezones: full IANA world list; city options include a suggested timezone
 */
@Service
public class GeoLocationService {

    private static final String CSC_BASE =
            "https://cdn.jsdelivr.net/gh/dr5hn/countries-states-cities-database@master";

    private final RestClient cscClient;
    private final RestClient countriesNowClient;
    private final RestClient nominatimClient;
    private final RestClient photonClient;
    private final RestClient geoNamesClient;

    private volatile List<GeoOption> cachedCountries;
    private volatile List<GeoOption> cachedNationalities;
    private volatile List<GeoOption> cachedAllTimezones;
    private volatile List<Map<String, Object>> rawCountries;
    private volatile List<Map<String, Object>> rawStates;
    private final Map<String, List<Map<String, Object>>> rawCitiesByCountry = new ConcurrentHashMap<>();
    private final Map<String, List<PostalRow>> postalByCountry = new ConcurrentHashMap<>();
    private final Map<String, List<GeoOption>> regionCache = new ConcurrentHashMap<>();
    private final Map<String, List<GeoOption>> cityCache = new ConcurrentHashMap<>();
    private final Map<String, List<GeoOption>> postalCache = new ConcurrentHashMap<>();

    public GeoLocationService(RestClient.Builder restClientBuilder) {
        this.cscClient = restClientBuilder.baseUrl(CSC_BASE).build();
        this.countriesNowClient = restClientBuilder.baseUrl("https://countriesnow.space").build();
        this.nominatimClient = restClientBuilder
                .baseUrl("https://nominatim.openstreetmap.org")
                .defaultHeader("User-Agent", "E-LOGI/1.0 (hr-geo)")
                .build();
        this.photonClient = restClientBuilder.baseUrl("https://photon.komoot.io").build();
        this.geoNamesClient = restClientBuilder.baseUrl("https://download.geonames.org").build();
    }

    public List<GeoOption> countries() {
        ensureCountriesLoaded();
        return cachedCountries;
    }

    public List<GeoOption> nationalities() {
        ensureCountriesLoaded();
        return cachedNationalities;
    }

    /** Full world IANA timezones (Region/City). countryCode is ignored. */
    public List<GeoOption> timezones(String countryCode) {
        ensureWorldTimezones();
        return cachedAllTimezones;
    }

    public List<GeoOption> regions(String countryCode) {
        String code = requireCountryCode(countryCode);
        return regionCache.computeIfAbsent(code, this::loadRegions);
    }

    public List<GeoOption> cities(String countryCode, String region) {
        String code = requireCountryCode(countryCode);
        String regionName = requireText(region, "region");
        String key = code + "|" + regionName.toLowerCase(Locale.ROOT);
        return cityCache.computeIfAbsent(key, ignored -> loadCities(code, regionName));
    }

    public List<GeoOption> postalCodes(String countryCode, String region, String city) {
        String code = requireCountryCode(countryCode);
        String regionName = requireText(region, "region");
        String cityName = requireText(city, "city");
        String key = code + "|" + regionName.toLowerCase(Locale.ROOT) + "|" + cityName.toLowerCase(Locale.ROOT);
        return postalCache.computeIfAbsent(key, ignored -> loadPostalCodes(code, regionName, cityName));
    }

    public String countryName(String countryCode) {
        String code = countryCode == null ? "" : countryCode.trim().toUpperCase(Locale.ROOT);
        return countries().stream()
                .filter(c -> c.value().equalsIgnoreCase(code))
                .map(GeoOption::label)
                .findFirst()
                .orElse(code);
    }

    private List<GeoOption> loadRegions(String countryCode) {
        ensureStatesLoaded();
        Set<String> names = new LinkedHashSet<>();
        for (Map<String, Object> state : rawStates) {
            if (!countryCode.equalsIgnoreCase(stringVal(state.get("country_code")))) {
                continue;
            }
            if (!isTopLevelRegion(state)) {
                continue;
            }
            String name = stringVal(state.get("name"));
            if (name != null && !name.isBlank()) {
                names.add(cleanRegionLabel(name.trim()));
            }
        }
        // Fallback if country has no hierarchy markers: keep all states
        if (names.isEmpty()) {
            for (Map<String, Object> state : rawStates) {
                if (!countryCode.equalsIgnoreCase(stringVal(state.get("country_code")))) {
                    continue;
                }
                String name = stringVal(state.get("name"));
                if (name != null && !name.isBlank()) {
                    names.add(name.trim());
                }
            }
        }
        return toOptions(names);
    }

    private static boolean isTopLevelRegion(Map<String, Object> state) {
        String parentId = stringVal(state.get("parent_id"));
        if (parentId != null && !parentId.isBlank() && !"null".equalsIgnoreCase(parentId)) {
            return false;
        }
        String level = stringVal(state.get("level"));
        if (level != null && !level.isBlank() && !"1".equals(level)) {
            return false;
        }
        String type = stringVal(state.get("type"));
        if (type != null) {
            String t = type.toLowerCase(Locale.ROOT);
            if (t.contains("province") || t.contains("prefecture") || t.contains("department")
                    || t.contains("county") || t.contains("district") && !t.contains("federal")) {
                // Still allow if no parent and level is 1 / empty (e.g. US states)
                if ("1".equals(level) || level == null || level.isBlank()) {
                    return !t.contains("province") && !t.contains("prefecture") && !t.contains("department");
                }
                return false;
            }
        }
        return true;
    }

    private static String cleanRegionLabel(String name) {
        return name
                .replace(" (EH)", "")
                .replace(" (EH-partial)", "")
                .trim();
    }

    private List<GeoOption> loadCities(String countryCode, String regionName) {
        Map<String, String> cityToTimezone = new LinkedHashMap<>();
        collectCscCities(cityToTimezone, countryCode, regionName);
        collectCountriesNowCities(cityToTimezone, countryCode, regionName);

        List<GeoOption> options = new ArrayList<>();
        for (Map.Entry<String, String> entry : cityToTimezone.entrySet()) {
            if (isProvinceLikeCityName(entry.getKey())) {
                continue;
            }
            options.add(new GeoOption(entry.getKey(), entry.getKey(), entry.getValue()));
        }
        options.sort(Comparator.comparing(GeoOption::label, String.CASE_INSENSITIVE_ORDER));
        return List.copyOf(options);
    }

    private static boolean isProvinceLikeCityName(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(" province")
                || lower.endsWith(" prefecture")
                || lower.endsWith(" region")
                || lower.endsWith(" department");
    }

    private void collectCscCities(Map<String, String> cityToTimezone, String countryCode, String regionName) {
        ensureStatesLoaded();
        List<Map<String, Object>> cities = rawCitiesByCountry.computeIfAbsent(countryCode, this::fetchCities);
        Map<String, Object> matchedRegion = findRegion(countryCode, regionName);
        Set<Integer> stateIds = new LinkedHashSet<>();
        Set<String> stateIsos = new LinkedHashSet<>();
        if (matchedRegion != null) {
            Integer id = asInt(matchedRegion.get("id"));
            if (id != null) {
                stateIds.add(id);
            }
            String iso = stringVal(matchedRegion.get("iso2"));
            if (iso != null) {
                stateIsos.add(iso);
            }
            String parentId = stringVal(matchedRegion.get("id"));
            for (Map<String, Object> state : rawStates) {
                if (!countryCode.equalsIgnoreCase(stringVal(state.get("country_code")))) {
                    continue;
                }
                String stateParent = stringVal(state.get("parent_id"));
                if (parentId != null && parentId.equals(stateParent)) {
                    Integer childId = asInt(state.get("id"));
                    if (childId != null) {
                        stateIds.add(childId);
                    }
                    String childIso = stringVal(state.get("iso2"));
                    if (childIso != null) {
                        stateIsos.add(childIso);
                    }
                }
            }
        }

        for (Map<String, Object> city : cities) {
            boolean match = false;
            Integer cityStateId = asInt(city.get("state_id"));
            String cityStateCode = stringVal(city.get("state_code"));
            if (cityStateId != null && stateIds.contains(cityStateId)) {
                match = true;
            } else if (cityStateCode != null && stateIsos.stream().anyMatch(cityStateCode::equalsIgnoreCase)) {
                match = true;
            } else {
                String cityStateName = stringVal(city.get("state_name"));
                if (cityStateName != null && cityStateName.equalsIgnoreCase(regionName)) {
                    match = true;
                }
            }
            if (!match) {
                continue;
            }
            String name = stringVal(city.get("name"));
            if (name == null || name.isBlank()) {
                continue;
            }
            String tz = stringVal(city.get("timezone"));
            cityToTimezone.putIfAbsent(name.trim(), blankToNull(tz));
        }
    }

    private void collectCountriesNowCities(Map<String, String> cityToTimezone, String countryCode, String regionName) {
        try {
            Map<String, Object> body = countriesNowClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/api/v0.1/countries/state/cities/q")
                            .queryParam("country", countryName(countryCode))
                            .queryParam("state", regionName)
                            .build())
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            if (body != null && body.get("data") instanceof List<?> list) {
                for (Object item : list) {
                    if (item instanceof String s && !s.isBlank() && !isProvinceLikeCityName(s.trim())) {
                        cityToTimezone.putIfAbsent(s.trim(), null);
                    }
                }
            }
        } catch (RuntimeException ignored) {
            // Best-effort merge
        }
    }

    private List<GeoOption> loadPostalCodes(String countryCode, String regionName, String cityName) {
        Set<String> codes = new LinkedHashSet<>();
        collectGeoNamesPostcodes(codes, countryCode, regionName, cityName);
        String country = countryName(countryCode);
        // Enrich with Photon results scoped to the selected city name
        collectPhotonPostcodesForCity(codes, cityName, country);
        if (codes.isEmpty()) {
            collectNominatimPostcodes(codes, cityName + ", " + regionName + ", " + country, countryCode);
            collectNominatimPostcodes(codes, "post office " + cityName + " " + country, countryCode);
        }
        return toOptions(codes);
    }

    private void collectGeoNamesPostcodes(
            Set<String> codes,
            String countryCode,
            String regionName,
            String cityName
    ) {
        List<PostalRow> rows = postalByCountry.computeIfAbsent(countryCode, this::fetchGeoNamesPostal);
        if (rows.isEmpty()) {
            return;
        }
        String cityNorm = normalize(cityName);
        String regionNorm = normalize(regionName);

        for (PostalRow row : rows) {
            if (cityNorm.equals(row.placeNorm())) {
                codes.add(row.postalCode());
            }
        }
        if (!codes.isEmpty()) {
            return;
        }

        for (PostalRow row : rows) {
            boolean placeMatch = row.placeNorm().startsWith(cityNorm + " ")
                    || row.placeNorm().contains(" " + cityNorm + " ")
                    || row.placeNorm().endsWith(" " + cityNorm)
                    || cityNorm.startsWith(row.placeNorm() + " ");
            if (!placeMatch) {
                continue;
            }
            if (regionNorm != null && !regionNorm.isBlank()
                    && row.admin1Norm() != null && !row.admin1Norm().isBlank()
                    && !row.admin1Norm().contains(regionNorm) && !regionNorm.contains(row.admin1Norm())) {
                continue;
            }
            codes.add(row.postalCode());
        }
    }

    private List<PostalRow> fetchGeoNamesPostal(String countryCode) {
        try {
            byte[] zipBytes = geoNamesClient.get()
                    .uri("/export/zip/{code}.zip", countryCode.toUpperCase(Locale.ROOT))
                    .retrieve()
                    .body(byte[].class);
            if (zipBytes == null || zipBytes.length == 0) {
                return List.of();
            }
            List<PostalRow> rows = new ArrayList<>();
            try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zipBytes))) {
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    if (entry.isDirectory() || !entry.getName().toUpperCase(Locale.ROOT).endsWith(".TXT")) {
                        continue;
                    }
                    BufferedReader reader = new BufferedReader(new InputStreamReader(zis, StandardCharsets.UTF_8));
                    String line;
                    while ((line = reader.readLine()) != null) {
                        String[] parts = line.split("\t");
                        if (parts.length < 4) {
                            continue;
                        }
                        String postal = parts[1].trim();
                        String place = parts[2].trim();
                        String admin1 = parts[3].trim();
                        if (postal.isBlank() || place.isBlank()) {
                            continue;
                        }
                        rows.add(new PostalRow(postal, place, normalize(place), normalize(admin1)));
                    }
                }
            }
            return List.copyOf(rows);
        } catch (Exception ex) {
            return List.of();
        }
    }

    private void collectNominatimPostcodes(Set<String> codes, String query, String countryCode) {
        try {
            List<Map<String, Object>> results = nominatimClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/search")
                            .queryParam("format", "json")
                            .queryParam("addressdetails", "1")
                            .queryParam("limit", "40")
                            .queryParam("countrycodes", countryCode.toLowerCase(Locale.ROOT))
                            .queryParam("q", query)
                            .build())
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            if (results == null) {
                return;
            }
            for (Map<String, Object> row : results) {
                Object addressObj = row.get("address");
                if (addressObj instanceof Map<?, ?> address) {
                    String postcode = stringVal(address.get("postcode"));
                    if (postcode != null && !postcode.isBlank()) {
                        codes.add(postcode.trim());
                    }
                }
            }
        } catch (RuntimeException ignored) {
            // Best-effort
        }
    }

    private void collectPhotonPostcodesForCity(Set<String> codes, String cityName, String country) {
        try {
            Map<String, Object> body = photonClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/api/")
                            .queryParam("q", cityName + ", " + country)
                            .queryParam("limit", "40")
                            .build())
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            if (body == null || !(body.get("features") instanceof List<?> features)) {
                return;
            }
            String cityNorm = normalize(cityName);
            for (Object feature : features) {
                if (!(feature instanceof Map<?, ?> featureMap)) {
                    continue;
                }
                Object propsObj = featureMap.get("properties");
                if (!(propsObj instanceof Map<?, ?> props)) {
                    continue;
                }
                String postcode = stringVal(props.get("postcode"));
                if (postcode == null || postcode.isBlank()) {
                    continue;
                }
                String propCity = firstNonBlank(
                        stringVal(props.get("city")),
                        stringVal(props.get("name")),
                        stringVal(props.get("town")),
                        stringVal(props.get("village"))
                );
                String propCityNorm = normalize(propCity);
                if (propCityNorm.equals(cityNorm)
                        || propCityNorm.startsWith(cityNorm + " ")
                        || cityNorm.startsWith(propCityNorm + " ")) {
                    codes.add(postcode.trim());
                }
            }
        } catch (RuntimeException ignored) {
            // Best-effort
        }
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return "";
    }

    private void ensureWorldTimezones() {
        if (cachedAllTimezones != null) {
            return;
        }
        List<GeoOption> zones = ZoneId.getAvailableZoneIds().stream()
                .filter(z -> z.contains("/"))
                .filter(z -> !z.startsWith("Etc/"))
                .sorted(String.CASE_INSENSITIVE_ORDER)
                .map(z -> new GeoOption(z, z))
                .toList();
        cachedAllTimezones = List.copyOf(zones);
    }

    private synchronized void ensureCountriesLoaded() {
        if (cachedCountries != null) {
            return;
        }
        List<Map<String, Object>> body = cscClient.get()
                .uri("/json/countries.json")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {
                });
        if (body == null) {
            throw new ApplicationException(ErrorCode.SERVICE_UNAVAILABLE, "Failed to load countries");
        }
        rawCountries = List.copyOf(body);
        List<GeoOption> countries = new ArrayList<>();
        List<GeoOption> nationalities = new ArrayList<>();
        Set<String> seenNationality = new LinkedHashSet<>();
        for (Map<String, Object> row : rawCountries) {
            String iso2 = stringVal(row.get("iso2"));
            String name = stringVal(row.get("name"));
            if (iso2 == null || name == null || iso2.isBlank() || name.isBlank()) {
                continue;
            }
            String code = iso2.toUpperCase(Locale.ROOT);
            countries.add(new GeoOption(code, name));
            String nationality = stringVal(row.get("nationality"));
            String nationalityLabel = nationality == null || nationality.isBlank() ? name : nationality.trim();
            if (seenNationality.add(nationalityLabel.toLowerCase(Locale.ROOT))) {
                nationalities.add(new GeoOption(nationalityLabel, nationalityLabel));
            }
        }
        countries.sort(Comparator.comparing(GeoOption::label, String.CASE_INSENSITIVE_ORDER));
        nationalities.sort(Comparator.comparing(GeoOption::label, String.CASE_INSENSITIVE_ORDER));
        cachedCountries = List.copyOf(countries);
        cachedNationalities = List.copyOf(nationalities);
        ensureWorldTimezones();
    }

    private synchronized void ensureStatesLoaded() {
        if (rawStates != null) {
            return;
        }
        ensureCountriesLoaded();
        List<Map<String, Object>> body = cscClient.get()
                .uri("/json/states.json")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {
                });
        if (body == null) {
            throw new ApplicationException(ErrorCode.SERVICE_UNAVAILABLE, "Failed to load regions");
        }
        rawStates = List.copyOf(body);
    }

    private List<Map<String, Object>> fetchCities(String countryCode) {
        try {
            List<Map<String, Object>> body = cscClient.get()
                    .uri("/contributions/cities/{code}.json", countryCode.toUpperCase(Locale.ROOT))
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            return body == null ? List.of() : List.copyOf(body);
        } catch (RuntimeException ex) {
            return List.of();
        }
    }

    private Map<String, Object> findRegion(String countryCode, String regionName) {
        ensureStatesLoaded();
        String wanted = cleanRegionLabel(regionName.trim());
        Map<String, Object> fallback = null;
        for (Map<String, Object> state : rawStates) {
            if (!countryCode.equalsIgnoreCase(stringVal(state.get("country_code")))) {
                continue;
            }
            String name = stringVal(state.get("name"));
            if (name == null) {
                continue;
            }
            String cleaned = cleanRegionLabel(name);
            if (cleaned.equalsIgnoreCase(wanted) || name.equalsIgnoreCase(regionName.trim())) {
                if (isTopLevelRegion(state)) {
                    return state;
                }
                if (fallback == null) {
                    fallback = state;
                }
            }
        }
        return fallback;
    }

    private static List<GeoOption> toOptions(Set<String> values) {
        List<GeoOption> options = new ArrayList<>();
        for (String value : values) {
            options.add(new GeoOption(value, value));
        }
        options.sort(Comparator.comparing(GeoOption::label, String.CASE_INSENSITIVE_ORDER));
        return List.copyOf(options);
    }

    private static String requireCountryCode(String countryCode) {
        if (countryCode == null || countryCode.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "countryCode is required");
        }
        return countryCode.trim().toUpperCase(Locale.ROOT);
    }

    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, field + " is required");
        }
        return value.trim();
    }

    private static String stringVal(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String normalize(String value) {
        if (value == null) {
            return "";
        }
        return value.toLowerCase(Locale.ROOT)
                .replace('é', 'e')
                .replace('è', 'e')
                .replace('ê', 'e')
                .replace('ë', 'e')
                .replace('à', 'a')
                .replace('â', 'a')
                .replace('ä', 'a')
                .replace('î', 'i')
                .replace('ï', 'i')
                .replace('ô', 'o')
                .replace('ö', 'o')
                .replace('ù', 'u')
                .replace('û', 'u')
                .replace('ü', 'u')
                .replace('ç', 'c')
                .replace('-', ' ')
                .replaceAll("[^a-z0-9 ]", "")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static Integer asInt(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return number.intValue();
        }
        try {
            return Integer.parseInt(String.valueOf(value));
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private record PostalRow(String postalCode, String place, String placeNorm, String admin1Norm) {
    }

    public record GeoOption(String value, String label, String timezone) {
        public GeoOption(String value, String label) {
            this(value, label, null);
        }
    }
}
