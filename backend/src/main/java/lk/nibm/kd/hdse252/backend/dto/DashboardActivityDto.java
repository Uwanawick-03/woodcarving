package lk.nibm.kd.hdse252.backend.dto;

import lombok.Builder;
import lombok.Value;

import java.time.LocalDate;

@Value
@Builder
public class DashboardActivityDto {
    String text;
    String time;
    LocalDate date;
}
