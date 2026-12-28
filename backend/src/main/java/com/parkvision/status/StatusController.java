package com.parkvision.status;

import com.parkvision.auth.LotAccess;
import com.parkvision.camera.Slot;
import com.parkvision.camera.SlotRepository;
import com.parkvision.camera.SlotStatus;
import java.time.Instant;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StatusController {
    record SlotView(Long id, String code, Long areaId, Long cameraId, SlotStatus status, Instant updatedAt) {
    }

    record Status(long total, long empty, long occupied, long unknown, double occupancyRate, List<SlotView> slots) {
    }

    private final SlotRepository slots;

    private final LotAccess access;

    StatusController(SlotRepository slots, LotAccess access) {
        this.access = access;
        this.slots = slots;
    }

    @GetMapping("/api/status")
    Status status(@RequestParam(required = false) Long lotId) {
        List<Slot> found = slots.findByLot(lotId, access.lots());
        long empty = count(found, SlotStatus.EMPTY);
        long occupied = count(found, SlotStatus.OCCUPIED);
        // ty le chi tinh tren cac o dang biet trang thai
        double rate = empty + occupied == 0 ? 0 : (double) occupied / (empty + occupied);
        return new Status(found.size(), empty, occupied, found.size() - empty - occupied, rate, found.stream()
                .map(s -> new SlotView(s.id, s.code, s.areaId, s.cameraId, s.status, s.updatedAt)).toList());
    }

    private static long count(List<Slot> slots, SlotStatus status) {
        return slots.stream().filter(s -> s.status == status).count();
    }
}
