package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.entity.SalesAssistant;
import lk.nibm.kd.hdse252.backend.repository.SalesAssistantRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.converter.HttpMessageNotReadableException;

import java.util.List;

@RestController
@RequestMapping("/api/assistants")
public class SalesAssistantController {

    private final SalesAssistantRepository repository;

    public SalesAssistantController(SalesAssistantRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<SalesAssistant> all() {
        return repository.findAll();
    }

    @PostMapping
    public ResponseEntity<SalesAssistant> create(@Valid @RequestBody SalesAssistant assistant) {
        assistant.setId(null);
        return ResponseEntity.ok(repository.save(assistant));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SalesAssistant> update(@PathVariable Long id, @Valid @RequestBody SalesAssistant assistant) {
        return repository.findById(id)
                .map(existing -> {
                    existing.setName(assistant.getName());
                    existing.setEmail(assistant.getEmail());
                    existing.setPhone(assistant.getPhone());
                    existing.setBankAccountNumber(assistant.getBankAccountNumber());
                    existing.setBankName(assistant.getBankName());
                    existing.setCommissionRate(assistant.getCommissionRate());
                    existing.setStatus(assistant.getStatus());
                    return ResponseEntity.ok(repository.save(existing));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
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
}

