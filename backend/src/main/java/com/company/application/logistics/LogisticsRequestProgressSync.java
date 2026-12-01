package com.company.application.logistics;

import java.util.UUID;

/** Called when linked warehouse tasks change so the parent request can advance. */
public interface LogisticsRequestProgressSync {

    void onLinkedTaskStarted(String documentType, UUID documentId);

    void onLinkedTaskCompleted(String documentType, UUID documentId);
}
