package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.CustomerReturn;
import lk.nibm.kd.hdse252.backend.entity.CustomerReturnItem;
import lk.nibm.kd.hdse252.backend.entity.Item;
import lk.nibm.kd.hdse252.backend.repository.CustomerReturnRepository;
import lk.nibm.kd.hdse252.backend.repository.ItemRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/customer-returns")
public class CustomerReturnController {

    private final CustomerReturnRepository repository;
    private final ItemRepository itemRepository;

    public CustomerReturnController(CustomerReturnRepository repository, ItemRepository itemRepository) {
        this.repository = repository;
        this.itemRepository = itemRepository;
    }

    @GetMapping
    public List<CustomerReturn> all() {
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<CustomerReturn> findById(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody CustomerReturn request) {
        // Generate return number if not provided
        if (request.getReturnNumber() == null || request.getReturnNumber().isEmpty()) {
            long count = repository.count();
            request.setReturnNumber("RET-" + LocalDate.now().getYear() + "-" + String.format("%03d", count + 1));
        }

        // Set date if not provided
        if (request.getDate() == null) {
            request.setDate(LocalDate.now());
        }

        // Set items' reference to parent
        if (request.getItems() != null) {
            for (CustomerReturnItem item : request.getItems()) {
                item.setCustomerReturn(request);
            }
        }

        // Update item stock
        if (request.getItems() != null) {
            for (CustomerReturnItem returnItem : request.getItems()) {
                if (returnItem.getItemId() != null && returnItem.getReturnQty() > 0) {
                    Optional<Item> itemOpt = itemRepository.findById(returnItem.getItemId());
                    if (itemOpt.isPresent()) {
                        Item item = itemOpt.get();
                        item.setStock(item.getStock() + returnItem.getReturnQty());
                        itemRepository.save(item);
                    }
                }
            }
        }

        request.setId(null);
        CustomerReturn saved = repository.save(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<CustomerReturn> update(@PathVariable Long id, @Valid @RequestBody CustomerReturn request) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        request.setId(id);
        if (request.getItems() != null) {
            for (CustomerReturnItem item : request.getItems()) {
                item.setCustomerReturn(request);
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

