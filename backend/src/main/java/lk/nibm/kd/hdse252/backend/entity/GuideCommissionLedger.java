package lk.nibm.kd.hdse252.backend.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Entity
@Table(name = "guide_commission_ledger")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GuideCommissionLedger {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "guide_id")
    private Guide guide;

    private String orderId;

    private LocalDate date;

    private double saleAmount;

    private double commissionAmount;

    private double rateUsed;

    private boolean paid;
}


