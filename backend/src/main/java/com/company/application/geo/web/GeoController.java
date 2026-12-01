package com.company.application.geo.web;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.geo.GeoLocationService;
import com.company.application.geo.GeoLocationService.GeoOption;

@RestController
@RequestMapping("/api/v1/geo")
public class GeoController {

    private final GeoLocationService geoLocationService;

    public GeoController(GeoLocationService geoLocationService) {
        this.geoLocationService = geoLocationService;
    }

    @GetMapping("/countries")
    @PreAuthorize("isAuthenticated()")
    public List<GeoOption> countries() {
        return geoLocationService.countries();
    }

    @GetMapping("/nationalities")
    @PreAuthorize("isAuthenticated()")
    public List<GeoOption> nationalities() {
        return geoLocationService.nationalities();
    }

    @GetMapping("/regions")
    @PreAuthorize("isAuthenticated()")
    public List<GeoOption> regions(@RequestParam String countryCode) {
        return geoLocationService.regions(countryCode);
    }

    @GetMapping("/cities")
    @PreAuthorize("isAuthenticated()")
    public List<GeoOption> cities(
            @RequestParam String countryCode,
            @RequestParam String region
    ) {
        return geoLocationService.cities(countryCode, region);
    }

    @GetMapping("/postal-codes")
    @PreAuthorize("isAuthenticated()")
    public List<GeoOption> postalCodes(
            @RequestParam String countryCode,
            @RequestParam String region,
            @RequestParam String city
    ) {
        return geoLocationService.postalCodes(countryCode, region, city);
    }

    @GetMapping("/timezones")
    @PreAuthorize("isAuthenticated()")
    public List<GeoOption> timezones(@RequestParam(required = false) String countryCode) {
        return geoLocationService.timezones(countryCode);
    }
}
