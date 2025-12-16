package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.*;
import lk.nibm.kd.hdse252.backend.repository.GuideCommissionLedgerRepository;
import lk.nibm.kd.hdse252.backend.repository.InvoiceRepository;
import lk.nibm.kd.hdse252.backend.repository.SalesOrderRepository;
import lk.nibm.kd.hdse252.backend.repository.ItemRepository;
import lk.nibm.kd.hdse252.backend.repository.SalesAssistantRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final InvoiceRepository invoiceRepository;
    private final SalesOrderRepository salesOrderRepository;
    private final ItemRepository itemRepository;
    private final GuideCommissionLedgerRepository ledgerRepository;
    private final SalesAssistantRepository salesAssistantRepository;

    public InvoiceController(InvoiceRepository invoiceRepository,
                             SalesOrderRepository salesOrderRepository,
                             ItemRepository itemRepository,
                             GuideCommissionLedgerRepository ledgerRepository,
                             SalesAssistantRepository salesAssistantRepository) {
        this.invoiceRepository = invoiceRepository;
        this.salesOrderRepository = salesOrderRepository;
        this.itemRepository = itemRepository;
        this.ledgerRepository = ledgerRepository;
        this.salesAssistantRepository = salesAssistantRepository;
    }

    @GetMapping
    public List<Invoice> all(@RequestParam(required = false) String search) {
        if (search != null && !search.trim().isEmpty()) {
            return invoiceRepository.searchInvoices(search.trim());
        }
        return invoiceRepository.findAll();
    }

    @PostMapping
    public ResponseEntity<Invoice> create(@Valid @RequestBody Invoice invoice) {
        invoice.setId(null);
        attachChildren(invoice);
        if (invoice.getIssuedDate() == null) {
            invoice.setIssuedDate(LocalDate.now());
        }
        // adjust stock for invoice items
        if (invoice.getItems() != null) {
            // validate availability first
            for (InvoiceItem item : invoice.getItems()) {
                if (item.getItemId() != null) {
                    var opt = itemRepository.findById(item.getItemId());
                    if (opt.isEmpty()) {
                        return ResponseEntity.status(404).build();
                    }
                    if (opt.get().getStock() < item.getQty()) {
                        return ResponseEntity.badRequest().build();
                    }
                }
            }
            // apply stock changes
            for (InvoiceItem item : invoice.getItems()) {
                if (item.getItemId() != null) {
                    var opt = itemRepository.findById(item.getItemId());
                    opt.ifPresent(it -> {
                        it.setStock(it.getStock() - item.getQty());
                        itemRepository.save(it);
                    });
                }
            }
        }

        Invoice saved = invoiceRepository.save(invoice);

        // link back to sales order
        if (saved.getOrderId() != null) {
            salesOrderRepository.findById(saved.getOrderId()).ifPresent(so -> {
                so.setInvoiceId(saved.getId());
                so.setStatus("Completed");
                salesOrderRepository.save(so);
            });

            double paidAmount = 0.0;
            if (saved.getPayments() != null) {
                paidAmount = saved.getPayments().stream()
                        .mapToDouble(p -> p != null ? p.getAmount() : 0.0)
                        .sum();
            }

            boolean paymentCompleted = paidAmount >= (saved.getTotal());
            if (paymentCompleted) {
                String orderKey = String.valueOf(saved.getOrderId());
                ledgerRepository.findByOrderId(orderKey).ifPresent(ledger -> {
                    ledger.setPaid(true);
                    ledgerRepository.save(ledger);
                });

                applySalesAssistantTotalsIfEligible(saved);
            }
        }

        return ResponseEntity.ok(saved);
    }

    @PostMapping("/{invoiceId}/payments")
    public ResponseEntity<Invoice> addPayment(@PathVariable Long invoiceId,
                                              @Valid @RequestBody InvoicePayment payment) {
        return invoiceRepository.findById(invoiceId)
                .map(inv -> {
                    payment.setId(null);
                    payment.setInvoice(inv);
                    inv.getPayments().add(payment);

                    Invoice saved = invoiceRepository.save(inv);

                    double paidAmount = 0.0;
                    if (saved.getPayments() != null) {
                        paidAmount = saved.getPayments().stream()
                                .mapToDouble(p -> p != null ? p.getAmount() : 0.0)
                                .sum();
                    }

                    boolean paymentCompleted = paidAmount >= (saved.getTotal());
                    if (paymentCompleted && saved.getOrderId() != null) {
                        String orderKey = String.valueOf(saved.getOrderId());
                        ledgerRepository.findByOrderId(orderKey).ifPresent(ledger -> {
                            ledger.setPaid(true);
                            ledgerRepository.save(ledger);
                        });

                        applySalesAssistantTotalsIfEligible(saved);
                    }

                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    private void applySalesAssistantTotalsIfEligible(Invoice invoice) {
        if (invoice == null || invoice.getOrderId() == null) return;

        Optional<SalesOrder> soOpt = salesOrderRepository.findById(invoice.getOrderId());
        if (soOpt.isEmpty()) return;

        SalesOrder so = soOpt.get();
        if (Boolean.TRUE.equals(so.getSalesAssistantApplied())) return;
        if (so.getSalesAssistantId() == null) return;

        salesAssistantRepository.findById(so.getSalesAssistantId()).ifPresent(sa -> {
            double saleAmount = so.getTotalAmount();
            double rate = sa.getCommissionRate();
            double commissionAmount = (saleAmount * rate) / 100.0;

            sa.setTotalSales(sa.getTotalSales() + saleAmount);
            sa.setTotalCommission(sa.getTotalCommission() + commissionAmount);
            sa.setSalesCount(sa.getSalesCount() + 1);
            salesAssistantRepository.save(sa);

            so.setSalesAssistantApplied(true);
            salesOrderRepository.save(so);
        });
    }

    private void attachChildren(Invoice invoice) {
        if (invoice.getItems() != null) {
            for (InvoiceItem item : invoice.getItems()) {
                item.setId(null);
                item.setInvoice(invoice);
            }
        }
        if (invoice.getPayments() != null) {
            for (InvoicePayment p : invoice.getPayments()) {
                p.setId(null);
                p.setInvoice(invoice);
            }
        }
    }
}


