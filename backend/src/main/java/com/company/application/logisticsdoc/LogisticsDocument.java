package com.company.application.logisticsdoc;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "logistics_documents")
public class LogisticsDocument {

    @Id
    private UUID id;

    @Column(name = "organisation_id", nullable = false)
    private UUID organisationId;

    @Column(nullable = false, length = 32)
    private String number;

    @Enumerated(EnumType.STRING)
    @Column(name = "document_kind", nullable = false, length = 48)
    private LogisticsDocumentKind documentKind;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_entity_type", nullable = false, length = 48)
    private LogisticsSourceEntityType sourceEntityType;

    @Column(name = "source_entity_id", nullable = false)
    private UUID sourceEntityId;

    @Column(name = "source_number", nullable = false, length = 64)
    private String sourceNumber = "";

    @Column(nullable = false, length = 240)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private LogisticsDocumentStatus status = LogisticsDocumentStatus.ISSUED;

    @Column(name = "version_no", nullable = false)
    private int versionNo = 1;

    @Column(name = "file_id")
    private UUID fileId;

    @Column(name = "warehouse_id")
    private UUID warehouseId;

    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    @Column(name = "issued_by_user_id")
    private UUID issuedByUserId;

    @Column(name = "archived_at")
    private Instant archivedAt;

    @Column(name = "validated_at")
    private Instant validatedAt;

    @Column(name = "validated_by_user_id")
    private UUID validatedByUserId;

    @Column(name = "signed_at")
    private Instant signedAt;

    @Column(name = "signed_by_name", nullable = false, length = 160)
    private String signedByName = "";

    @Column(name = "signature_note", nullable = false, columnDefinition = "text")
    private String signatureNote = "";

    @Column(name = "metadata_json", nullable = false, columnDefinition = "text")
    private String metadataJson = "{}";

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (issuedAt == null) {
            issuedAt = now;
        }
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getOrganisationId() {
        return organisationId;
    }

    public void setOrganisationId(UUID organisationId) {
        this.organisationId = organisationId;
    }

    public String getNumber() {
        return number;
    }

    public void setNumber(String number) {
        this.number = number;
    }

    public LogisticsDocumentKind getDocumentKind() {
        return documentKind;
    }

    public void setDocumentKind(LogisticsDocumentKind documentKind) {
        this.documentKind = documentKind;
    }

    public LogisticsSourceEntityType getSourceEntityType() {
        return sourceEntityType;
    }

    public void setSourceEntityType(LogisticsSourceEntityType sourceEntityType) {
        this.sourceEntityType = sourceEntityType;
    }

    public UUID getSourceEntityId() {
        return sourceEntityId;
    }

    public void setSourceEntityId(UUID sourceEntityId) {
        this.sourceEntityId = sourceEntityId;
    }

    public String getSourceNumber() {
        return sourceNumber;
    }

    public void setSourceNumber(String sourceNumber) {
        this.sourceNumber = sourceNumber;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public LogisticsDocumentStatus getStatus() {
        return status;
    }

    public void setStatus(LogisticsDocumentStatus status) {
        this.status = status;
    }

    public int getVersionNo() {
        return versionNo;
    }

    public void setVersionNo(int versionNo) {
        this.versionNo = versionNo;
    }

    public UUID getFileId() {
        return fileId;
    }

    public void setFileId(UUID fileId) {
        this.fileId = fileId;
    }

    public UUID getWarehouseId() {
        return warehouseId;
    }

    public void setWarehouseId(UUID warehouseId) {
        this.warehouseId = warehouseId;
    }

    public Instant getIssuedAt() {
        return issuedAt;
    }

    public void setIssuedAt(Instant issuedAt) {
        this.issuedAt = issuedAt;
    }

    public UUID getIssuedByUserId() {
        return issuedByUserId;
    }

    public void setIssuedByUserId(UUID issuedByUserId) {
        this.issuedByUserId = issuedByUserId;
    }

    public Instant getArchivedAt() {
        return archivedAt;
    }

    public void setArchivedAt(Instant archivedAt) {
        this.archivedAt = archivedAt;
    }

    public Instant getValidatedAt() {
        return validatedAt;
    }

    public void setValidatedAt(Instant validatedAt) {
        this.validatedAt = validatedAt;
    }

    public UUID getValidatedByUserId() {
        return validatedByUserId;
    }

    public void setValidatedByUserId(UUID validatedByUserId) {
        this.validatedByUserId = validatedByUserId;
    }

    public Instant getSignedAt() {
        return signedAt;
    }

    public void setSignedAt(Instant signedAt) {
        this.signedAt = signedAt;
    }

    public String getSignedByName() {
        return signedByName;
    }

    public void setSignedByName(String signedByName) {
        this.signedByName = signedByName;
    }

    public String getSignatureNote() {
        return signatureNote;
    }

    public void setSignatureNote(String signatureNote) {
        this.signatureNote = signatureNote;
    }

    public String getMetadataJson() {
        return metadataJson;
    }

    public void setMetadataJson(String metadataJson) {
        this.metadataJson = metadataJson;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public Instant getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(Instant deletedAt) {
        this.deletedAt = deletedAt;
    }
}