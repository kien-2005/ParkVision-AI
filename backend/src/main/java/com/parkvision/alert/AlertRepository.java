package com.parkvision.alert;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlertRepository extends JpaRepository<Alert, Long> {
    Optional<Alert> findByCameraIdAndClosedAtIsNull(Long cameraId);

    List<Alert> findTop200ByOrderByOpenedAtDesc();

    List<Alert> findByClosedAtIsNullOrderByOpenedAtDesc();
}
