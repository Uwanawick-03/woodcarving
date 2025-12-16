package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.PurchaseOrder;
import lk.nibm.kd.hdse252.backend.entity.PurchaseOrderItem;
import lk.nibm.kd.hdse252.backend.repository.PurchaseOrderRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/purchase-orders")
public class PurchaseOrderController {

    private final PurchaseOrderRepository repository;

    public PurchaseOrderController(PurchaseOrderRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<PurchaseOrder> all() {
        return repository.findAll();
    }

    @PostMapping
    public ResponseEntity<PurchaseOrder> create(@Valid @RequestBody PurchaseOrder order) {
        order.setId(null);
        attachItems(order);
        if (order.getOrderDate() == null) {
            order.setOrderDate(LocalDate.now());
        }
        return ResponseEntity.ok(repository.save(order));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PurchaseOrder> update(@PathVariable Long id, @Valid @RequestBody PurchaseOrder order) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        order.setId(id);
        attachItems(order);
        return ResponseEntity.ok(repository.save(order));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void attachItems(PurchaseOrder order) {
        if (order.getItems() != null) {
            for (PurchaseOrderItem it : order.getItems()) {
                it.setId(null);
                it.setPurchaseOrder(order);
            }
        }
    }
}


