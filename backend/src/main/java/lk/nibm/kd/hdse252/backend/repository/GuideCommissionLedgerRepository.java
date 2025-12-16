package lk.nibm.kd.hdse252.backend.repository;

import lk.nibm.kd.hdse252.backend.entity.Guide;
import lk.nibm.kd.hdse252.backend.entity.GuideCommissionLedger;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GuideCommissionLedgerRepository extends JpaRepository<GuideCommissionLedger, Long> {
    List<GuideCommissionLedger> findByGuide(Guide guide);

    Optional<GuideCommissionLedger> findByOrderId(String orderId);
}


