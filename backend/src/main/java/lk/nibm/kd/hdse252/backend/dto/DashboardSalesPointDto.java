package lk.nibm.kd.hdse252.backend.dto;

import lombok.Builder;
import lombok.Value;

import java.time.LocalDate;

@Value
@Builder
public class DashboardSalesPointDto {
    LocalDate date;
    double total;
}
