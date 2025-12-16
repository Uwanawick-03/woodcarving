package lk.nibm.kd.hdse252.backend.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "sales_assistants")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SalesAssistant {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    private String name;

    @NotBlank
    @Email
    private String email;

    @NotBlank
    private String phone;

    private String bankAccountNumber;
    private String bankName;

    private double commissionRate;
    private double totalSales;
    private double totalCommission;
    private int salesCount;
    private String status;
}

