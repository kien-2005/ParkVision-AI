package com.parkvision.alert;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlertRepository extends JpaRepository<Alert, Long> {
    Optional<Alert> findByCameraIdAndTypeAndClosedAtIsNull(Long cameraId, String type);

    List<Alert> findTop200ByOrderByOpenedAtDesc();

    List<Alert> findByClosedAtIsNullOrderByOpenedAtDesc();

    List<Alert> findByClosedAtIsNullAndCameraIdInOrderByOpenedAtDesc(java.util.Collection<Long> cameraIds);

    List<Alert> findTop200ByCameraIdInOrderByOpenedAtDesc(java.util.Collection<Long> cameraIds);
}
