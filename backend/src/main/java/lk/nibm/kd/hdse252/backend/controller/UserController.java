package lk.nibm.kd.hdse252.backend.controller;

import jakarta.validation.Valid;
import lk.nibm.kd.hdse252.backend.dto.AuthResponse;
import lk.nibm.kd.hdse252.backend.dto.LoginRequest;
import lk.nibm.kd.hdse252.backend.dto.UserDto;
import lk.nibm.kd.hdse252.backend.entity.UserAccount;
import lk.nibm.kd.hdse252.backend.repository.UserAccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserAccountRepository userAccountRepository;

    public UserController(UserAccountRepository userAccountRepository) {
        this.userAccountRepository = userAccountRepository;
    }

    @GetMapping
    public List<UserDto> findAll() {
        return userAccountRepository.findAll().stream().map(this::toDto).collect(Collectors.toList());
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserDto> findById(@PathVariable Long id) {
        return userAccountRepository.findById(id)
                .map(user -> ResponseEntity.ok(toDto(user)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody UserAccount request) {
        if (userAccountRepository.existsByEmail(request.getEmail())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body("Email already exists");
        }
        if (userAccountRepository.existsByUsername(request.getUsername())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body("Username already exists");
        }
        request.setId(null);
        UserAccount saved = userAccountRepository.save(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(saved));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserDto> update(@PathVariable Long id, @RequestBody UserAccount request) {
        Optional<UserAccount> existingOpt = userAccountRepository.findById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        UserAccount existing = existingOpt.get();
        existing.setName(request.getName() != null ? request.getName() : existing.getName());
        existing.setEmail(request.getEmail() != null ? request.getEmail() : existing.getEmail());
        existing.setUsername(request.getUsername() != null ? request.getUsername() : existing.getUsername());
        existing.setRole(request.getRole() != null ? request.getRole() : existing.getRole());
        existing.setStatus(request.getStatus() != null ? request.getStatus() : existing.getStatus());
        if (StringUtils.hasText(request.getPassword())) {
            existing.setPassword(request.getPassword());
        }
        UserAccount saved = userAccountRepository.save(existing);
        return ResponseEntity.ok(toDto(saved));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!userAccountRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        userAccountRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        Optional<UserAccount> userOpt = userAccountRepository.findByUsername(request.getUsername());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().success(false).message("Invalid credentials").build());
        }
        UserAccount user = userOpt.get();
        if (!user.getPassword().equals(request.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(AuthResponse.builder().success(false).message("Invalid credentials").build());
        }
        return ResponseEntity.ok(AuthResponse.builder()
                .success(true)
                .message("Login successful")
                .user(toDto(user))
                .build());
    }

    private UserDto toDto(UserAccount user) {
        return UserDto.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .username(user.getUsername())
                .role(user.getRole())
                .status(user.getStatus())
                .build();
    }
}

