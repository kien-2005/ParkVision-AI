package com.parkvision.history;

import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SlotEventRepository extends JpaRepository<SlotEvent, Long> {
    @Query("select new com.parkvision.history.HistoryRow(e.slotId, s.code, e.status, e.at) "
            + "from SlotEvent e, Slot s where e.slotId = s.id and (:slotId is null or e.slotId = :slotId) "
            + "and s.areaId in (select a.id from Area a where a.lotId in :allowed) "
            + "and e.at >= :from and e.at <= :to order by e.at desc, e.id desc")
    List<HistoryRow> search(Long slotId, java.util.Collection<Long> allowed, Instant from, Instant to, Pageable page);

    List<SlotEvent> findBySlotIdInAndAtBeforeOrderByAtAscIdAsc(List<Long> slotIds, Instant before);
}
