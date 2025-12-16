package lk.nibm.kd.hdse252.backend.repository;

import lk.nibm.kd.hdse252.backend.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerRepository extends JpaRepository<Customer, Long> {
}

