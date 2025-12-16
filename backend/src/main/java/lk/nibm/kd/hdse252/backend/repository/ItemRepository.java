package lk.nibm.kd.hdse252.backend.repository;

import lk.nibm.kd.hdse252.backend.entity.Item;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ItemRepository extends JpaRepository<Item, Long> {
    boolean existsByBarcode(String barcode);
}

