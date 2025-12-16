package lk.nibm.kd.hdse252.backend.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "customer_return_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CustomerReturnItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "customer_return_id")
    @JsonBackReference("return-items")
    private CustomerReturn customerReturn;

    private Long itemId;
    private String itemName;
    private int returnQty;
    private double unitPrice;
    private String reason;
}

