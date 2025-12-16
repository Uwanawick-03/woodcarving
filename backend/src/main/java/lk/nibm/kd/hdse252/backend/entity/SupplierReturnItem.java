package lk.nibm.kd.hdse252.backend.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "supplier_return_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SupplierReturnItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "supplier_return_id")
    @JsonBackReference("supplier-return-items")
    private SupplierReturn supplierReturn;

    private Long itemId;
    private String itemName;
    private int returnQty;
    private double unitCost;
    private String reason;
}

