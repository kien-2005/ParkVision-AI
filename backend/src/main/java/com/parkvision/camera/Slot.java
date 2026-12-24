package com.parkvision.camera;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "slots")
public class Slot {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "area_id")
    public Long areaId;
    @Column(name = "camera_id")
    public Long cameraId;
    public String code;
    @JdbcTypeCode(SqlTypes.JSON)
    public List<List<Double>> polygon;
    @Enumerated(EnumType.STRING)
    public SlotStatus status = SlotStatus.UNKNOWN;
    @Column(name = "updated_at")
    public Instant updatedAt = Instant.now();
}
