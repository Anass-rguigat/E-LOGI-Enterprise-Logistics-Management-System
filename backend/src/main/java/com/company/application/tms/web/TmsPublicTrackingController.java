package com.company.application.tms.web;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.company.application.tms.TmsTrackingService;
import com.company.application.tms.web.TmsDtos.PublicTrackResponse;

@RestController
@RequestMapping("/api/v1/public/track")
public class TmsPublicTrackingController {

    private final TmsTrackingService trackingService;

    public TmsPublicTrackingController(TmsTrackingService trackingService) {
        this.trackingService = trackingService;
    }

    @GetMapping("/{token}")
    @Transactional(readOnly = true)
    public PublicTrackResponse track(@PathVariable String token) {
        return PublicTrackResponse.from(trackingService.publicTrack(token));
    }
}
