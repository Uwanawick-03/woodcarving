package lk.nibm.kd.hdse252.backend.controller;

import lk.nibm.kd.hdse252.backend.entity.GuideCommissionLedger;
import lk.nibm.kd.hdse252.backend.repository.GuideCommissionLedgerRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/guide-commissions")
public class GuideCommissionReportController {

    private final GuideCommissionLedgerRepository ledgerRepository;

    public GuideCommissionReportController(GuideCommissionLedgerRepository ledgerRepository) {
        this.ledgerRepository = ledgerRepository;
    }

    @GetMapping
    public List<GuideCommissionLedger> all() {
        return ledgerRepository.findAll();
    }
}


