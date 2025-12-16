package lk.nibm.kd.hdse252.backend.dto;

import lombok.Builder;
import lombok.Value;

import java.util.List;

@Value
@Builder
public class DashboardDto {
    double totalSales;
    long orders;
    long customers;
    double stockValue;

    List<DashboardRecentOrderDto> recentOrders;
    List<DashboardActivityDto> recentActivity;

    List<DashboardSalesPointDto> salesLast30Days;
}
