package com.company.application.files;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.files")
public class FilesProperties {

    /**
     * Absolute or process-relative directory for uploaded bytes.
     */
    private String storagePath = "./data/files";

    /**
     * Max upload size in bytes (default 10 MiB).
     */
    private long maxSizeBytes = 10_485_760L;

    public String getStoragePath() {
        return storagePath;
    }

    public void setStoragePath(String storagePath) {
        this.storagePath = storagePath;
    }

    public long getMaxSizeBytes() {
        return maxSizeBytes;
    }

    public void setMaxSizeBytes(long maxSizeBytes) {
        this.maxSizeBytes = maxSizeBytes;
    }
}
