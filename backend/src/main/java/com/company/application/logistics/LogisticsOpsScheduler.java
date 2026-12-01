package com.company.application.logistics;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class LogisticsOpsScheduler {

    private static final Logger log = LoggerFactory.getLogger(LogisticsOpsScheduler.class);

    private final LogisticsRequestService requestService;

    public LogisticsOpsScheduler(LogisticsRequestService requestService) {
        this.requestService = requestService;
    }

    @Scheduled(fixedDelayString = "${app.logistics.spawn-poll-ms:60000}")
    public void spawnScheduledTasks() {
        try {
            int n = requestService.spawnReadyRequests();
            if (n > 0) {
                log.info("Spawned warehouse tasks for {} scheduled logistics request(s)", n);
            }
        } catch (RuntimeException ex) {
            log.error("Logistics scheduled spawn job failed", ex);
        }
    }

    @Scheduled(fixedDelayString = "${app.logistics.delay-poll-ms:300000}")
    public void notifyDelayed() {
        try {
            int n = requestService.notifyDelayedRequests();
            if (n > 0) {
                log.info("Sent delay notifications for {} logistics request(s)", n);
            }
        } catch (RuntimeException ex) {
            log.error("Logistics delay notification job failed", ex);
        }
    }
}
