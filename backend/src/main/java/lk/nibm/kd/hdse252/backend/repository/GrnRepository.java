package lk.nibm.kd.hdse252.backend.repository;

import lk.nibm.kd.hdse252.backend.entity.Grn;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GrnRepository extends JpaRepository<Grn, Long> {
    
    @Query("SELECT g FROM Grn g WHERE " +
           "LOWER(g.grnNumber) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(g.supplierName) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(g.poNumber) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "CAST(g.poId AS string) LIKE CONCAT('%', :query, '%')")
    List<Grn> searchGrns(@Param("query") String query);
}


