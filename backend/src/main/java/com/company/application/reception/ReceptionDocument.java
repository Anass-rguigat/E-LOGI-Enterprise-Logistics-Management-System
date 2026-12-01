package com.company.application.reception;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "reception_documents")
public class ReceptionDocument {

    @Id
    private UUID id;

    @Column(name = "reception_id", nullable = false)
    private UUID receptionId;

    @Column(nullable = false, length = 200)
    private String label = "";

    @Column(name = "file_id")
    private UUID fileId;

    @Column(name = "external_url", length = 1024)
    private String externalUrl;

    @Column(nullable = false, columnDefinition = "text")
    private String notes = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getReceptionId() { return receptionId; }
    public void setReceptionId(UUID receptionId) { this.receptionId = receptionId; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public UUID getFileId() { return fileId; }
    public void setFileId(UUID fileId) { this.fileId = fileId; }
    public String getExternalUrl() { return externalUrl; }
    public void setExternalUrl(String externalUrl) { this.externalUrl = externalUrl; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
}
