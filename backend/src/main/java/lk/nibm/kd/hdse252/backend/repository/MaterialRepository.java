package lk.nibm.kd.hdse252.backend.repository;

import lk.nibm.kd.hdse252.backend.entity.Material;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaterialRepository extends JpaRepository<Material, Long> {
    boolean existsByNameIgnoreCase(String name);
}


