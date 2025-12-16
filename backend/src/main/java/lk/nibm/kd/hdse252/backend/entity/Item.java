package lk.nibm.kd.hdse252.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Item {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true)
    private String barcode;

    @NotBlank
    private String name;

    private String type;
    private String woodType;
    private String finishedType;
    private String sizeValue;
    private String sizeUnit;
    private boolean carved;
    private double cost;
    private double price;
    private int stock;
    private int minStock;
    private String supplier;
}

