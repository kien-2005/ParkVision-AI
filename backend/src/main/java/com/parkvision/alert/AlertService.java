package com.parkvision.alert;

import com.parkvision.camera.Camera;
import com.parkvision.camera.CameraRepository;
import com.parkvision.camera.SlotRepository;
import com.parkvision.camera.SlotStatus;
import com.parkvision.status.SlotStatusService;
import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AlertService {
    private final AlertRepository alerts;
    private final CameraRepository cameras;
    private final SlotRepository slots;
    private final SlotStatusService statuses;
    private final Duration timeout;

    AlertService(AlertRepository alerts, CameraRepository cameras, SlotRepository slots,
                 SlotStatusService statuses, @Value("${parkvision.camera-timeout-seconds}") long seconds) {
        this.alerts = alerts;
        this.cameras = cameras;
        this.slots = slots;
        this.statuses = statuses;
        this.timeout = Duration.ofSeconds(seconds);
    }

    @Scheduled(fixedDelayString = "${parkvision.alert-check-ms}", initialDelayString = "${parkvision.alert-check-ms}")
    @Transactional
    public void checkNow() {
        check(Instant.now());
    }

    /** Camera im qua lau: mo mot canh bao va dua cac o ve UNKNOWN. */
    @Transactional
    public void check(Instant now) {
        for (Camera camera : cameras.findByLastSeenAtBefore(now.minus(timeout))) {
            if (alerts.findByCameraIdAndClosedAtIsNull(camera.id).isEmpty()) {
                Alert alert = new Alert();
                alert.cameraId = camera.id;
                alert.message = "Mat tin hieu tu camera " + camera.name;
                alert.openedAt = now;
                alerts.save(alert);
            }
            slots.findByCameraIdOrderByCode(camera.id)
                    .forEach(slot -> statuses.change(slot, SlotStatus.UNKNOWN, now));
        }
    }

    public void close(long cameraId, Instant now) {
        alerts.findByCameraIdAndClosedAtIsNull(cameraId).ifPresent(alert -> alert.closedAt = now);
    }
}
