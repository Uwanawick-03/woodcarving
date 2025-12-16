package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.Guide;
import lk.nibm.kd.hdse252.backend.entity.GuideCommissionLedger;
import lk.nibm.kd.hdse252.backend.entity.SalesOrder;
import lk.nibm.kd.hdse252.backend.entity.SalesOrderItem;
import lk.nibm.kd.hdse252.backend.repository.GuideCommissionLedgerRepository;
import lk.nibm.kd.hdse252.backend.repository.GuideRepository;
import lk.nibm.kd.hdse252.backend.repository.SalesOrderRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/sales-orders")
public class SalesOrderController {

    private final SalesOrderRepository repository;
    private final GuideRepository guideRepository;
    private final GuideCommissionLedgerRepository ledgerRepository;

    public SalesOrderController(SalesOrderRepository repository,
                                GuideRepository guideRepository,
                                GuideCommissionLedgerRepository ledgerRepository) {
        this.repository = repository;
        this.guideRepository = guideRepository;
        this.ledgerRepository = ledgerRepository;
    }

    @GetMapping
    public List<SalesOrder> all() {
        return repository.findAll();
    }

    @PostMapping
    public ResponseEntity<SalesOrder> create(@Valid @RequestBody SalesOrder order) {
        order.setId(null);
        attachItems(order);
        if (order.getOrderDate() == null) {
            order.setOrderDate(LocalDate.now());
        }
        if (order.getSalesAssistantApplied() == null) {
            order.setSalesAssistantApplied(false);
        }
        SalesOrder saved = repository.save(order);
        upsertCommission(saved);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SalesOrder> update(@PathVariable Long id, @Valid @RequestBody SalesOrder order) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        order.setId(id);
        attachItems(order);
        if (order.getSalesAssistantApplied() == null) {
            order.setSalesAssistantApplied(false);
        }
        SalesOrder saved = repository.save(order);
        upsertCommission(saved);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        // best-effort cleanup of ledger entry (if any)
        ledgerRepository.findByOrderId(String.valueOf(id)).ifPresent(ledgerRepository::delete);
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void upsertCommission(SalesOrder so) {
        if (so == null || so.getId() == null) return;

        String orderKey = String.valueOf(so.getId());
        Optional<GuideCommissionLedger> existingOpt = ledgerRepository.findByOrderId(orderKey);

        if (so.getGuideId() == null) {
            existingOpt.ifPresent(ledgerRepository::delete);
            return;
        }

        Optional<Guide> guideOpt = guideRepository.findById(so.getGuideId());
        if (guideOpt.isEmpty()) {
            // invalid guide id -> delete existing ledger row to avoid orphan commissions
            existingOpt.ifPresent(ledgerRepository::delete);
            return;
        }

        Guide guide = guideOpt.get();
        double rate = guide.getCommissionRate();
        double saleAmount = so.getTotalAmount();
        double commissionAmount = (saleAmount * rate) / 100.0;

        GuideCommissionLedger ledger = existingOpt.orElseGet(GuideCommissionLedger::new);
        ledger.setGuide(guide);
        ledger.setOrderId(orderKey);
        ledger.setDate(so.getOrderDate() != null ? so.getOrderDate() : LocalDate.now());
        ledger.setSaleAmount(saleAmount);
        ledger.setRateUsed(rate);
        ledger.setCommissionAmount(commissionAmount);
        if (ledger.getId() == null) {
            ledger.setPaid(false);
        }

        ledgerRepository.save(ledger);
    }

    private void attachItems(SalesOrder order) {
        if (order.getItems() != null) {
            for (SalesOrderItem it : order.getItems()) {
                it.setId(null);
                it.setSalesOrder(order);
            }
        }
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<String> handleValidation(MethodArgumentNotValidException ex) {
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .orElse("Validation failed");
        return ResponseEntity.badRequest().body(msg);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<String> handleNotReadable(HttpMessageNotReadableException ex) {
        String msg = ex.getMostSpecificCause() != null && ex.getMostSpecificCause().getMessage() != null
                ? ex.getMostSpecificCause().getMessage()
                : "Invalid request body";
        return ResponseEntity.badRequest().body(msg);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<String> handleGeneric(Exception ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "Internal server error";
        Throwable cause = ex.getCause();
        if (cause != null && cause.getMessage() != null) {
            msg = cause.getMessage();
        }
        return ResponseEntity.status(500).body(msg);
    }
}


