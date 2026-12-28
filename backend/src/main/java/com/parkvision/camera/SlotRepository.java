package com.parkvision.camera;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SlotRepository extends JpaRepository<Slot, Long> {
    List<Slot> findByCameraIdOrderByCode(Long cameraId);

    @Query("select s from Slot s, Area a where s.areaId = a.id and (:lotId is null or a.lotId = :lotId) "
            + "order by s.cameraId, s.code")
    List<Slot> findByLot(Long lotId);

    @Query("select s from Slot s, Area a where s.areaId = a.id and (:lotId is null or a.lotId = :lotId) "
            + "and a.lotId in :allowed order by s.cameraId, s.code")
    List<Slot> findByLot(Long lotId, java.util.Collection<Long> allowed);
}
