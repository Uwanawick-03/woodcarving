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
@Table(name = "sales_orders")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SalesOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true)
    private String soNumber;

    private Long customerId;
    private String customerName;

    private Long guideId;

    private Long salesAssistantId;

    private Boolean salesAssistantApplied = false;

    private LocalDate orderDate;
    private String orderType;
    private String status;
    private double totalAmount;
    private String notes;

    private Long invoiceId;

    @OneToMany(mappedBy = "salesOrder", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference("so-items")
    private List<SalesOrderItem> items = new ArrayList<>();
}


