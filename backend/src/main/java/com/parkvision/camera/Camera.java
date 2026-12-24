package com.parkvision.camera;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

@Entity
@Table(name = "cameras")
public class Camera {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @NotNull
    @Column(name = "lot_id")
    public Long lotId;
    @NotBlank
    @Size(max = 100)
    public String name;
    @Size(max = 500)
    @Column(name = "source_url")
    public String sourceUrl;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(name = "last_seen_at")
    public Instant lastSeenAt;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(name = "created_at", insertable = false, updatable = false)
    public Instant createdAt;
}
