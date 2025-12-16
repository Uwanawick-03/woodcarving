package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.MaterialCostCalculation;
import lk.nibm.kd.hdse252.backend.entity.MaterialCostComponent;
import lk.nibm.kd.hdse252.backend.repository.MaterialCostCalculationRepository;
import lk.nibm.kd.hdse252.backend.repository.MaterialRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/material-costs")
public class MaterialCostCalculationController {

    private final MaterialCostCalculationRepository repository;
    private final MaterialRepository materialRepository;

    public MaterialCostCalculationController(MaterialCostCalculationRepository repository, MaterialRepository materialRepository) {
        this.repository = repository;
        this.materialRepository = materialRepository;
    }

    @GetMapping
    public List<MaterialCostCalculation> all() {
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<MaterialCostCalculation> byId(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<MaterialCostCalculation> create(@Valid @RequestBody MaterialCostCalculation request) {
        attachChildren(request);
        if (request.getDate() == null) {
            request.setDate(LocalDate.now());
        }
        request.setId(null);
        MaterialCostCalculation saved = repository.save(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void attachChildren(MaterialCostCalculation calc) {
        if (calc.getComponents() != null) {
            for (MaterialCostComponent c : calc.getComponents()) {
                c.setId(null);
                c.setCalculation(calc);
                if (c.getMaterialId() != null) {
                    materialRepository.findById(c.getMaterialId()).ifPresent(m -> {
                        c.setMaterialName(m.getName());
                        // snapshot cost to preserve history even if material price changes later
                        if (c.getUnitCostSnapshot() <= 0) {
                            c.setUnitCostSnapshot(m.getUnitCost());
                        }
                    });
                }
            }
        }
    }
}


