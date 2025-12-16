package lk.nibm.kd.hdse252.backend.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "grn_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GrnItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "grn_id")
    @JsonBackReference("grn-items")
    private Grn grn;

    private Long itemId;
    private String itemName;
    private int orderedQty;
    private int receivedQty;
    private int confirmedQty;
    private double unitCost;
}


