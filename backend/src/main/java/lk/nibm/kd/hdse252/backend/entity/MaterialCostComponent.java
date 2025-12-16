package lk.nibm.kd.hdse252.backend.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "material_cost_components")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class MaterialCostComponent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "calculation_id")
    @JsonBackReference("mc-components")
    private MaterialCostCalculation calculation;

    private Long materialId;

    @NotBlank
    private String materialName;

    @Min(0)
    private double qty;

    @Min(0)
    private double unitCostSnapshot;
}


