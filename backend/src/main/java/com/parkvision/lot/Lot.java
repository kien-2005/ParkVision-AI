package com.parkvision.lot;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "lots")
public class Lot {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @NotBlank
    @Size(max = 100)
    public String name;
    @Size(max = 200)
    public String address;
    /** Khong gui khi sua thi giu nguyen. */
    @Column(name = "public_visible")
    public Boolean publicVisible;
}
