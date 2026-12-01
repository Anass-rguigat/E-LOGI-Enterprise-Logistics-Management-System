package com.company.application.warehouse.web;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.authorization.Permissions;
import com.company.application.warehouse.OrganisationService;
import com.company.application.warehouse.UpdateOrganisationCommand;

@RestController
@RequestMapping("/api/v1/organisation")
public class OrganisationController {

    private final OrganisationService organisationService;

    public OrganisationController(OrganisationService organisationService) {
        this.organisationService = organisationService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.ORG_READ + "')")
    @Transactional(readOnly = true)
    public OrganisationResponse get() {
        return OrganisationResponse.from(organisationService.getSingleton());
    }

    @PutMapping
    @PreAuthorize("hasAuthority('" + Permissions.ORG_UPDATE + "')")
    public OrganisationResponse update(@Valid @RequestBody UpdateOrganisationRequest request) {
        return OrganisationResponse.from(organisationService.update(new UpdateOrganisationCommand(
                request.code(),
                request.legalName(),
                request.tradeName(),
                request.registrationNumber(),
                request.taxId(),
                request.email(),
                request.phone(),
                request.website(),
                request.addressLine1(),
                request.addressLine2(),
                request.city(),
                request.region(),
                request.postalCode(),
                request.countryCode(),
                request.timezone(),
                request.defaultCurrency(),
                request.status(),
                request.notes()
        )));
    }

    @PostMapping(path = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('" + Permissions.ORG_UPDATE + "')")
    public OrganisationResponse uploadLogo(@RequestParam("file") MultipartFile file) {
        return OrganisationResponse.from(organisationService.uploadLogo(file));
    }

    @DeleteMapping("/logo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('" + Permissions.ORG_UPDATE + "')")
    public void clearLogo() {
        organisationService.clearLogo();
    }
}
