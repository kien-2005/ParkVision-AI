package com.parkvision.history;

import com.parkvision.camera.SlotStatus;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "slot_events")
public class SlotEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "slot_id")
    public Long slotId;
    @Enumerated(EnumType.STRING)
    public SlotStatus status;
    public Instant at;

    protected SlotEvent() {
    }

    public SlotEvent(Long slotId, SlotStatus status, Instant at) {
        this.slotId = slotId;
        this.status = status;
        this.at = at;
    }
}
