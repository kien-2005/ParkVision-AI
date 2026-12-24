package com.parkvision.history;

import com.parkvision.camera.SlotStatus;
import java.time.Instant;

public record HistoryRow(Long slotId, String code, SlotStatus status, Instant at) {
}
