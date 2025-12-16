package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.RolePermission;
import lk.nibm.kd.hdse252.backend.repository.RolePermissionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/permissions")
public class PermissionController {

    private final RolePermissionRepository repository;

    public PermissionController(RolePermissionRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<RolePermission> all() {
        return repository.findAll();
    }

    @GetMapping("/{role}")
    public ResponseEntity<RolePermission> byRole(@PathVariable String role) {
        Optional<RolePermission> perm = repository.findByRole(role);
        return perm.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<RolePermission> upsert(@Valid @RequestBody RolePermission permission) {
        Optional<RolePermission> existing = repository.findByRole(permission.getRole());
        existing.ifPresent(p -> permission.setId(p.getId()));
        RolePermission saved = repository.save(permission);
        return ResponseEntity.ok(saved);
    }
}

