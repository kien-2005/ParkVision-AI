package com.parkvision.status;

import com.parkvision.camera.Slot;
import com.parkvision.camera.SlotStatus;
import com.parkvision.history.SlotEvent;
import com.parkvision.history.SlotEventRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;

/** Noi duy nhat doi trang thai o: chi ghi lich su khi trang thai thuc su doi. */
@Service
public class SlotStatusService {
    private final SlotEventRepository events;

    SlotStatusService(SlotEventRepository events) {
        this.events = events;
    }

    /** Goi trong mot transaction, slot phai la entity dang duoc quan ly. */
    public void change(Slot slot, SlotStatus status, Instant at) {
        if (slot.status != status) {
            slot.status = status;
            slot.updatedAt = at;
            events.save(new SlotEvent(slot.id, status, at));
        }
    }
}
