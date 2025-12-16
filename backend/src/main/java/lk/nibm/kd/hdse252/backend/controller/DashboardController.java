package lk.nibm.kd.hdse252.backend.controller;

import lk.nibm.kd.hdse252.backend.dto.DashboardActivityDto;
import lk.nibm.kd.hdse252.backend.dto.DashboardDto;
import lk.nibm.kd.hdse252.backend.dto.DashboardRecentOrderDto;
import lk.nibm.kd.hdse252.backend.dto.DashboardSalesPointDto;
import lk.nibm.kd.hdse252.backend.entity.Invoice;
import lk.nibm.kd.hdse252.backend.entity.SalesOrder;
import lk.nibm.kd.hdse252.backend.entity.StockAdjustment;
import lk.nibm.kd.hdse252.backend.repository.CustomerRepository;
import lk.nibm.kd.hdse252.backend.repository.InvoiceRepository;
import lk.nibm.kd.hdse252.backend.repository.ItemRepository;
import lk.nibm.kd.hdse252.backend.repository.SalesOrderRepository;
import lk.nibm.kd.hdse252.backend.repository.StockAdjustmentRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final InvoiceRepository invoiceRepository;
    private final SalesOrderRepository salesOrderRepository;
    private final CustomerRepository customerRepository;
    private final ItemRepository itemRepository;
    private final StockAdjustmentRepository stockAdjustmentRepository;

    public DashboardController(InvoiceRepository invoiceRepository,
                               SalesOrderRepository salesOrderRepository,
                               CustomerRepository customerRepository,
                               ItemRepository itemRepository,
                               StockAdjustmentRepository stockAdjustmentRepository) {
        this.invoiceRepository = invoiceRepository;
        this.salesOrderRepository = salesOrderRepository;
        this.customerRepository = customerRepository;
        this.itemRepository = itemRepository;
        this.stockAdjustmentRepository = stockAdjustmentRepository;
    }

    @GetMapping
    public DashboardDto get() {
        double totalSales = invoiceRepository.findAll().stream().mapToDouble(Invoice::getTotal).sum();
        long orders = salesOrderRepository.count();
        long customers = customerRepository.count();
        double stockValue = itemRepository.findAll().stream().mapToDouble(i -> i.getStock() * i.getCost()).sum();

        LocalDate today = LocalDate.now();
        LocalDate fromDate = today.minusDays(29);

        Map<LocalDate, Double> salesByDay = invoiceRepository.findAll().stream()
                .collect(Collectors.groupingBy(inv -> {
                    LocalDate d = inv.getIssuedDate();
                    return d != null ? d : today;
                }, Collectors.summingDouble(Invoice::getTotal)))
                .entrySet().stream()
                .filter(e -> e.getKey() != null)
                .filter(e -> !e.getKey().isBefore(fromDate) && !e.getKey().isAfter(today))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));

        List<DashboardSalesPointDto> salesLast30Days = new ArrayList<>();
        for (int i = 0; i < 30; i++) {
            LocalDate d = fromDate.plusDays(i);
            double total = salesByDay.getOrDefault(d, 0.0);
            salesLast30Days.add(DashboardSalesPointDto.builder().date(d).total(total).build());
        }

        List<DashboardRecentOrderDto> recentOrders = salesOrderRepository.findAll().stream()
                .sorted(Comparator.comparing(SalesOrder::getOrderDate, Comparator.nullsLast(Comparator.naturalOrder())).reversed())
                .limit(5)
                .map(so -> DashboardRecentOrderDto.builder()
                        .id(so.getId())
                        .customer(so.getCustomerName())
                        .amount(so.getTotalAmount())
                        .status(so.getStatus())
                        .date(so.getOrderDate())
                        .build())
                .collect(Collectors.toList());

        List<DashboardActivityDto> activity = new ArrayList<>();

        for (Invoice inv : invoiceRepository.findAll()) {
            if (inv.getIssuedDate() != null) {
                activity.add(DashboardActivityDto.builder()
                        .text("Created Invoice #" + safe(inv.getInvoiceNumber(), "INV-" + inv.getId()))
                        .time(timeAgo(inv.getIssuedDate()))
                        .date(inv.getIssuedDate())
                        .build());
            }
        }

        for (StockAdjustment sa : stockAdjustmentRepository.findAll()) {
            if (sa.getDate() != null) {
                String itemName = sa.getItemName() != null ? sa.getItemName() : (sa.getItemId() != null ? ("Item #" + sa.getItemId()) : "Item");
                activity.add(DashboardActivityDto.builder()
                        .text("Stock adjusted for " + itemName)
                        .time(timeAgo(sa.getDate()))
                        .date(sa.getDate())
                        .build());
            }
        }

        List<DashboardActivityDto> recentActivity = activity.stream()
                .sorted(Comparator.comparing(DashboardActivityDto::getDate, Comparator.nullsLast(Comparator.naturalOrder())).reversed())
                .limit(5)
                .collect(Collectors.toList());

        return DashboardDto.builder()
                .totalSales(totalSales)
                .orders(orders)
                .customers(customers)
                .stockValue(stockValue)
                .recentOrders(recentOrders)
                .recentActivity(recentActivity)
                .salesLast30Days(salesLast30Days)
                .build();
    }

    private static String safe(String s, String fallback) {
        return (s == null || s.trim().isEmpty()) ? fallback : s;
    }

    private static String timeAgo(LocalDate date) {
        if (date == null) return "";
        long days = ChronoUnit.DAYS.between(date, LocalDate.now());
        if (days <= 0) return "Today";
        if (days == 1) return "1d ago";
        return days + "d ago";
    }
}
