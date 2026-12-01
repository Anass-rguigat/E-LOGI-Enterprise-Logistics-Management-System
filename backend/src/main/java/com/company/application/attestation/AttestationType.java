package com.company.application.attestation;

public enum AttestationType {
    TRAVAIL("Attestation de travail"),
    SALAIRE("Attestation de salaire"),
    REMUNERATION("Attestation de rémunération"),
    PRESENCE("Attestation de présence"),
    STAGE("Attestation de stage"),
    FIN_TRAVAIL("Attestation de fin de travail"),
    CESSATION_ACTIVITE("Attestation de cessation d'activité"),
    FONCTION("Attestation de fonction"),
    ANCIENNETE("Attestation d'ancienneté"),
    CONGE("Attestation de congé"),
    REPRISE_TRAVAIL("Attestation de reprise du travail");

    private final String title;

    AttestationType(String title) {
        this.title = title;
    }

    public String getTitle() {
        return title;
    }
}
