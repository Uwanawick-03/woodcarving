package lk.nibm.kd.hdse252.backend.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "material_cost_calculations")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class MaterialCostCalculation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    private String productName;

    private LocalDate date;

    @Min(1)
    private int units;

    @Min(0)
    private double laborPerUnit;

    @Min(0)
    private double overheadPct;

    @Min(0)
    private double matCostPerUnit;

    @Min(0)
    private double totalPerUnit;

    @Min(0)
    private double totalBatch;

    @OneToMany(mappedBy = "calculation", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference("mc-components")
    private List<MaterialCostComponent> components = new ArrayList<>();
}


