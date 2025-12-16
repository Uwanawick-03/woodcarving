package lk.nibm.kd.hdse252.backend.dto;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class AuthResponse {
    boolean success;
    String message;
    UserDto user;
}

