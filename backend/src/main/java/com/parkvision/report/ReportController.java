package com.parkvision.report;

import com.parkvision.auth.LotAccess;
import static com.parkvision.common.ApiErrors.badRequest;

import com.parkvision.camera.SlotRepository;
import com.parkvision.camera.SlotStatus;
import com.parkvision.history.SlotEvent;
import com.parkvision.history.SlotEventRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ReportController {
    record Hour(Instant hour, double occupancyRate) {
    }

    private final SlotRepository slots;
    private final SlotEventRepository events;

    private final LotAccess access;

    ReportController(SlotRepository slots, SlotEventRepository events, LotAccess access) {
        this.access = access;
        this.slots = slots;
        this.events = events;
    }

    @GetMapping("/api/reports/occupancy")
    Object occupancy(@RequestParam long lotId, @RequestParam Instant from, @RequestParam Instant to,
                     @RequestParam(required = false) String format) {
        access.require(lotId);
        if (!from.isBefore(to) || Duration.between(from, to).toDays() > 31) {
            throw badRequest("from phai truoc to va khoang toi da 31 ngay");
        }
        List<Hour> hours = hours(lotId, from, to.isAfter(Instant.now()) ? Instant.now() : to);
        if (!"csv".equals(format)) {
            return hours;
        }
        String csv = "hour,occupancyRate\n" + hours.stream()
                .map(h -> String.format(Locale.ROOT, "%s,%.4f\n", h.hour(), h.occupancyRate()))
                .collect(Collectors.joining());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"occupancy.csv\"")
                .header(HttpHeaders.CONTENT_TYPE, "text/csv;charset=UTF-8")
                .body(csv);
    }

    /** Ty le theo gio = tong thoi gian co xe / tong thoi gian biet trang thai, tren moi o cua bai. */
    private List<Hour> hours(long lotId, Instant from, Instant to) {
        SortedMap<Instant, long[]> totals = new TreeMap<>(); // gio -> {co xe, da biet} (mili giay)
        List<Long> ids = slots.findByLot(lotId).stream().map(s -> s.id).toList();
        Map<Long, List<SlotEvent>> bySlot = events.findBySlotIdInAndAtBeforeOrderByAtAscIdAsc(ids, to).stream()
                .collect(Collectors.groupingBy(e -> e.slotId));
        for (List<SlotEvent> history : bySlot.values()) {
            for (int i = 0; i < history.size(); i++) {
                SlotStatus status = history.get(i).status;
                Instant start = history.get(i).at.isBefore(from) ? from : history.get(i).at;
                Instant end = i + 1 < history.size() ? history.get(i + 1).at : to;
                while (status != SlotStatus.UNKNOWN && start.isBefore(end)) {
                    Instant hour = start.truncatedTo(ChronoUnit.HOURS);
                    Instant next = hour.plus(1, ChronoUnit.HOURS);
                    Instant stop = end.isBefore(next) ? end : next;
                    long millis = Duration.between(start, stop).toMillis();
                    long[] total = totals.computeIfAbsent(hour, h -> new long[2]);
                    total[0] += status == SlotStatus.OCCUPIED ? millis : 0;
                    total[1] += millis;
                    start = stop;
                }
            }
        }
        return totals.entrySet().stream()
                .map(e -> new Hour(e.getKey(), (double) e.getValue()[0] / e.getValue()[1])).toList();
    }
}
