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
        cameras.findAll().forEach(camera -> check(camera, now));
    }

    /** Goi trong mot transaction. Camera chua tung gui thi tinh tu luc duoc tao. */
    public void check(Camera camera, Instant now) {
        Instant lastSignal = camera.lastSeenAt != null ? camera.lastSeenAt : camera.createdAt;
        Instant lostAt = lastSignal.plus(timeout);
        if (!lostAt.isBefore(now)) {
            return;
        }
        if (alerts.findByCameraIdAndTypeAndClosedAtIsNull(camera.id, "CAMERA_LOST").isEmpty()) {
            Alert alert = new Alert();
            alert.cameraId = camera.id;
            alert.message = "Mat tin hieu tu camera " + camera.name;
            alert.openedAt = now;
            alerts.save(alert);
        }
        // ghi moc theo luc mat tin hieu, khong phai luc phat hien, de bao cao khong tinh khoang nay
        slots.findByCameraIdOrderByCode(camera.id)
                .forEach(slot -> statuses.change(slot, SlotStatus.UNKNOWN, lostAt));
    }

    public void close(long cameraId, Instant now) {
        alerts.findByCameraIdAndTypeAndClosedAtIsNull(cameraId, "CAMERA_LOST").ifPresent(alert -> alert.closedAt = now);
    }
}
