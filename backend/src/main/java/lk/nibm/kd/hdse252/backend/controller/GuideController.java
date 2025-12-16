package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.Guide;
import lk.nibm.kd.hdse252.backend.entity.GuideCommissionLedger;
import lk.nibm.kd.hdse252.backend.repository.GuideCommissionLedgerRepository;
import lk.nibm.kd.hdse252.backend.repository.GuideRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/guides")
public class GuideController {

    private final GuideRepository guideRepository;
    private final GuideCommissionLedgerRepository ledgerRepository;

    public GuideController(GuideRepository guideRepository,
                           GuideCommissionLedgerRepository ledgerRepository) {
        this.guideRepository = guideRepository;
        this.ledgerRepository = ledgerRepository;
    }

    @GetMapping
    public List<Guide> all() {
        return guideRepository.findAll();
    }

    @PostMapping
    public ResponseEntity<Guide> create(@Valid @RequestBody Guide guide) {
        guide.setId(null);
        return ResponseEntity.ok(guideRepository.save(guide));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Guide> update(@PathVariable Long id, @Valid @RequestBody Guide guide) {
        if (!guideRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        guide.setId(id);
        return ResponseEntity.ok(guideRepository.save(guide));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {

        return guideRepository.findById(id)
                .<ResponseEntity<Void>>map(guide -> {
                    ledgerRepository.findByGuide(guide)
                            .forEach(ledgerRepository::delete);
                    guideRepository.delete(guide);
                    return ResponseEntity.noContent().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // --- Ledger endpoints (optional, to match basic front-end behaviour) ---

    @GetMapping("/{id}/ledger")
    public ResponseEntity<List<GuideCommissionLedger>> guideLedger(@PathVariable Long id) {
        return guideRepository.findById(id)
                .map(guide -> ResponseEntity.ok(ledgerRepository.findByGuide(guide)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/ledger")
    public ResponseEntity<?> addLedgerEntry(@PathVariable Long id,
                                            @RequestBody GuideCommissionLedger body) {
        return guideRepository.findById(id)
                .map(guide -> {
                    body.setId(null);
                    body.setGuide(guide);
                    if (body.getDate() == null) {
                        body.setDate(LocalDate.now());
                    }
                    return ResponseEntity.ok(ledgerRepository.save(body));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}


