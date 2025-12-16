package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.Item;
import lk.nibm.kd.hdse252.backend.entity.SupplierReturn;
import lk.nibm.kd.hdse252.backend.entity.SupplierReturnItem;
import lk.nibm.kd.hdse252.backend.repository.ItemRepository;
import lk.nibm.kd.hdse252.backend.repository.SupplierReturnRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/supplier-returns")
public class SupplierReturnController {

    private final SupplierReturnRepository repository;
    private final ItemRepository itemRepository;

    public SupplierReturnController(SupplierReturnRepository repository, ItemRepository itemRepository) {
        this.repository = repository;
        this.itemRepository = itemRepository;
    }

    @GetMapping
    public List<SupplierReturn> all() {
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<SupplierReturn> findById(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody SupplierReturn request) {
        // Generate return number if not provided
        if (request.getReturnNumber() == null || request.getReturnNumber().isEmpty()) {
            long count = repository.count();
            request.setReturnNumber("SRET-" + LocalDate.now().getYear() + "-" + String.format("%03d", count + 1));
        }

        // Set date if not provided
        if (request.getDate() == null) {
            request.setDate(LocalDate.now());
        }

        // Set items' reference to parent
        if (request.getItems() != null) {
            for (SupplierReturnItem item : request.getItems()) {
                item.setSupplierReturn(request);
            }
        }

        // Update item stock (decrement stock for supplier returns)
        if (request.getItems() != null) {
            for (SupplierReturnItem returnItem : request.getItems()) {
                if (returnItem.getItemId() != null && returnItem.getReturnQty() > 0) {
                    Optional<Item> itemOpt = itemRepository.findById(returnItem.getItemId());
                    if (itemOpt.isPresent()) {
                        Item item = itemOpt.get();
                        item.setStock(Math.max(0, item.getStock() - returnItem.getReturnQty()));
                        itemRepository.save(item);
                    }
                }
            }
        }

        request.setId(null);
        SupplierReturn saved = repository.save(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SupplierReturn> update(@PathVariable Long id, @Valid @RequestBody SupplierReturn request) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        request.setId(id);
        if (request.getItems() != null) {
            for (SupplierReturnItem item : request.getItems()) {
                item.setSupplierReturn(request);
            }
        }
        return ResponseEntity.ok(repository.save(request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}

