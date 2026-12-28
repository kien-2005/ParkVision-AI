package com.parkvision.alert;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "alerts")
public class Alert {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "camera_id")
    public Long cameraId;
    public String message;
    /** CAMERA_LOST hoac NO_PARKING. */
    public String type = "CAMERA_LOST";
    @Column(name = "opened_at")
    public Instant openedAt;
    @Column(name = "closed_at")
    public Instant closedAt;
}
