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
@Table(name = "supplier_returns")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SupplierReturn {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true)
    private String returnNumber;

    private Long grnId;
    private LocalDate date;
    private double totalAmount;
    private String method;
    private String reason;

    @OneToMany(mappedBy = "supplierReturn", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference("supplier-return-items")
    private List<SupplierReturnItem> items = new ArrayList<>();
}

