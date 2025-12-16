package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.Grn;
import lk.nibm.kd.hdse252.backend.entity.GrnItem;
import lk.nibm.kd.hdse252.backend.entity.Item;
import lk.nibm.kd.hdse252.backend.repository.GrnRepository;
import lk.nibm.kd.hdse252.backend.repository.PurchaseOrderRepository;
import lk.nibm.kd.hdse252.backend.repository.ItemRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/grns")
public class GrnController {

    private final GrnRepository repository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final ItemRepository itemRepository;

    public GrnController(GrnRepository repository, PurchaseOrderRepository purchaseOrderRepository, ItemRepository itemRepository) {
        this.repository = repository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.itemRepository = itemRepository;
    }

    @GetMapping
    public List<Grn> all(@RequestParam(required = false) String search) {
        if (search != null && !search.trim().isEmpty()) {
            return repository.searchGrns(search.trim());
        }
        return repository.findAll();
    }

    @PostMapping
    public ResponseEntity<Grn> create(@Valid @RequestBody Grn grn) {
        grn.setId(null);
        attachItems(grn);
        if (grn.getReceivedDate() == null) {
            grn.setReceivedDate(LocalDate.now());
        }
        Grn saved = repository.save(grn);

        // increment item stock based on received/confirmed qty
        if (saved.getItems() != null) {
            for (GrnItem gi : saved.getItems()) {
                int addQty = gi.getConfirmedQty() > 0 ? gi.getConfirmedQty()
                        : (gi.getReceivedQty() > 0 ? gi.getReceivedQty() : gi.getOrderedQty());
                if (addQty > 0 && gi.getItemId() != null) {
                    Optional<Item> itemOpt = itemRepository.findById(gi.getItemId());
                    itemOpt.ifPresent(item -> {
                        item.setStock(item.getStock() + addQty);
                        itemRepository.save(item);
                    });
                }
            }
        }

        // If linked to PO, mark as Received
        if (saved.getPoId() != null) {
            purchaseOrderRepository.findById(saved.getPoId()).ifPresent(po -> {
                po.setStatus("Received");
                purchaseOrderRepository.save(po);
            });
        }
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Grn> update(@PathVariable Long id, @Valid @RequestBody Grn grn) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        grn.setId(id);
        attachItems(grn);
        return ResponseEntity.ok(repository.save(grn));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void attachItems(Grn grn) {
        if (grn.getItems() != null) {
            for (GrnItem it : grn.getItems()) {
                it.setId(null);
                it.setGrn(grn);
            }
        }
    }
}


