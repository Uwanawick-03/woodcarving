package lk.nibm.kd.hdse252.backend.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "purchase_orders")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PurchaseOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Human-readable PO number, e.g. PO-2025-001 */
    @Column(unique = true)
    private String poNumber;

    private Long supplierId;
    private String supplierName;

    private LocalDate orderDate;
    private LocalDate expectedDeliveryDate;
    private String status;
    private double totalAmount;
    private String notes;

    @OneToMany(mappedBy = "purchaseOrder", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference("po-items")
    private List<PurchaseOrderItem> items = new ArrayList<>();
}


