package com.parkvision.lot;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "areas")
public class Area {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "lot_id", updatable = false)
    public Long lotId;
    @NotBlank
    @Size(max = 100)
    public String name;
}
