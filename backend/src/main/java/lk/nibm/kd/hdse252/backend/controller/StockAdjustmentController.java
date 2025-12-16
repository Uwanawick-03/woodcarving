package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.Item;
import lk.nibm.kd.hdse252.backend.entity.StockAdjustment;
import lk.nibm.kd.hdse252.backend.repository.ItemRepository;
import lk.nibm.kd.hdse252.backend.repository.StockAdjustmentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/stock-adjustments")
public class StockAdjustmentController {

    private final StockAdjustmentRepository repository;
    private final ItemRepository itemRepository;

    public StockAdjustmentController(StockAdjustmentRepository repository, ItemRepository itemRepository) {
        this.repository = repository;
        this.itemRepository = itemRepository;
    }

    @GetMapping
    public List<StockAdjustment> all() {
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<StockAdjustment> byId(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody StockAdjustment request) {
        if (request.getItemId() == null) {
            return ResponseEntity.badRequest().body("itemId is required");
        }
        if (request.getQty() <= 0) {
            return ResponseEntity.badRequest().body("qty must be greater than 0");
        }
        Optional<Item> itemOpt = itemRepository.findById(request.getItemId());
        if (itemOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Item not found");
        }

        Item item = itemOpt.get();
        int previous = item.getStock();
        int newStock = previous;
        String type = request.getType() == null ? "" : request.getType();
        int qty = request.getQty();

        switch (type) {
            case "Damage (Discard)":
            case "Correction (Subtract)":
                if (qty > previous) {
                    return ResponseEntity.badRequest().body("Cannot subtract more than available stock");
                }
                newStock = previous - qty;
                break;
            case "Correction (Add)":
                newStock = previous + qty;
                break;
            default:
                return ResponseEntity.badRequest().body("Invalid adjustment type");
        }

        // apply int stock without rounding drift
        item.setStock(newStock);
        itemRepository.save(item);

        if (request.getDate() == null) {
            request.setDate(LocalDate.now());
        }
        request.setId(null);
        request.setItemName(item.getName());
        request.setPreviousStock(previous);
        request.setNewStock(newStock);

        StockAdjustment saved = repository.save(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}


