package com.company.application.warehouse;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.company.application.common.exception.ResourceNotFoundException;
import com.company.application.files.FileStorageService;
import com.company.application.files.StoredFile;

@Service
public class OrganisationService {

    private final OrganisationRepository organisationRepository;
    private final FileStorageService fileStorageService;

    public OrganisationService(
            OrganisationRepository organisationRepository,
            FileStorageService fileStorageService
    ) {
        this.organisationRepository = organisationRepository;
        this.fileStorageService = fileStorageService;
    }

    @Transactional(readOnly = true)
    public Organisation getSingleton() {
        return organisationRepository.findFirstByOrderByCreatedAtAsc()
                .orElseThrow(() -> new ResourceNotFoundException("Organisation not configured"));
    }

    @Transactional
    public Organisation update(UpdateOrganisationCommand command) {
        Organisation org = getSingleton();
        if (command.code() != null && !command.code().isBlank()) {
            org.setCode(command.code().trim().toUpperCase());
        }
        if (command.legalName() != null) {
            org.setLegalName(command.legalName().trim());
        }
        if (command.tradeName() != null) {
            org.setTradeName(command.tradeName().trim());
        }
        if (command.registrationNumber() != null) {
            org.setRegistrationNumber(blankToNull(command.registrationNumber()));
        }
        if (command.taxId() != null) {
            org.setTaxId(blankToNull(command.taxId()));
        }
        if (command.email() != null) {
            org.setEmail(blankToNull(command.email()));
        }
        if (command.phone() != null) {
            org.setPhone(blankToNull(command.phone()));
        }
        if (command.website() != null) {
            org.setWebsite(blankToNull(command.website()));
        }
        if (command.addressLine1() != null) {
            org.setAddressLine1(blankToNull(command.addressLine1()));
        }
        if (command.addressLine2() != null) {
            org.setAddressLine2(blankToNull(command.addressLine2()));
        }
        if (command.city() != null) {
            org.setCity(blankToNull(command.city()));
        }
        if (command.region() != null) {
            org.setRegion(blankToNull(command.region()));
        }
        if (command.postalCode() != null) {
            org.setPostalCode(blankToNull(command.postalCode()));
        }
        if (command.countryCode() != null) {
            String cc = blankToNull(command.countryCode());
            org.setCountryCode(cc == null ? null : cc.toUpperCase());
        }
        if (command.timezone() != null && !command.timezone().isBlank()) {
            org.setTimezone(command.timezone().trim());
        }
        if (command.defaultCurrency() != null && !command.defaultCurrency().isBlank()) {
            org.setDefaultCurrency(command.defaultCurrency().trim().toUpperCase());
        }
        if (command.status() != null) {
            org.setStatus(command.status());
        }
        if (command.notes() != null) {
            org.setNotes(command.notes());
        }
        return organisationRepository.save(org);
    }

    @Transactional
    public Organisation uploadLogo(MultipartFile file) {
        Organisation org = getSingleton();
        UUID previousId = parseFileId(org.getLogoUrl());
        StoredFile stored = fileStorageService.storeImage(file);
        org.setLogoUrl(FileStorageService.publicUrl(stored.getId()));
        Organisation saved = organisationRepository.save(org);
        if (previousId != null) {
            try {
                fileStorageService.delete(previousId);
            } catch (RuntimeException ignored) {
                // previous file may already be gone
            }
        }
        return saved;
    }

    @Transactional
    public Organisation clearLogo() {
        Organisation org = getSingleton();
        UUID previousId = parseFileId(org.getLogoUrl());
        org.setLogoUrl(null);
        Organisation saved = organisationRepository.save(org);
        if (previousId != null) {
            try {
                fileStorageService.delete(previousId);
            } catch (RuntimeException ignored) {
                // ignore cleanup failures
            }
        }
        return saved;
    }

    private static UUID parseFileId(String logoUrl) {
        if (logoUrl == null || logoUrl.isBlank()) {
            return null;
        }
        String prefix = "/api/v1/files/";
        int idx = logoUrl.indexOf(prefix);
        if (idx < 0) {
            return null;
        }
        String idPart = logoUrl.substring(idx + prefix.length()).trim();
        int slash = idPart.indexOf('/');
        if (slash >= 0) {
            idPart = idPart.substring(0, slash);
        }
        try {
            return UUID.fromString(idPart);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
