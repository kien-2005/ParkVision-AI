package com.parkvision.history;

import com.parkvision.auth.LotAccess;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class HistoryController {
    private final SlotEventRepository events;

    private final LotAccess access;

    HistoryController(SlotEventRepository events, LotAccess access) {
        this.access = access;
        this.events = events;
    }

    @GetMapping("/api/history")
    List<HistoryRow> history(@RequestParam(required = false) Long slotId,
                             @RequestParam(required = false) Instant from,
                             @RequestParam(required = false) Instant to,
                             @RequestParam(defaultValue = "0") int page) {
        return events.search(slotId, access.lots(), from == null ? Instant.EPOCH : from, to == null ? Instant.now() : to,
                PageRequest.of(Math.max(page, 0), 100));
    }
}
