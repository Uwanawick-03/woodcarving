package lk.nibm.kd.hdse252.backend.dto;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class UserDto {
    Long id;
    String name;
    String email;
    String username;
    String role;
    String status;
}

