package com.cateringbox.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.cateringbox.exception.ApiException;
import com.cateringbox.model.MealOrder;
import com.cateringbox.model.MenuItem;
import com.cateringbox.model.OrderStatus;
import com.cateringbox.repository.MealOrderRepository;
import com.cateringbox.repository.MenuItemRepository;
import com.cateringbox.repository.QuantityChangeLogRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class MealOrderService43Test {

  @Mock
  private MealOrderRepository mealOrderRepository;

  @Mock
  private MenuItemRepository menuItemRepository;

  @Mock
  private QuantityChangeLogRepository quantityChangeLogRepository;

  private MealOrderService service;

  @BeforeEach
  void setUp() {
    service =
        new MealOrderService(
            mealOrderRepository, menuItemRepository, quantityChangeLogRepository, "2026-12-16");
  }

  private MenuItem menuItem(Long id, int unitPrice, int dailyLimit) {
    MenuItem item = new MenuItem();
    item.setId(id);
    item.setName("Item " + id);
    item.setUnitPrice(unitPrice);
    item.setDailyLimit(dailyLimit);
    return item;
  }

  private MealOrder order(Long id, MenuItem item, LocalDate date, int qty, int baseAmount, int addedAmount, OrderStatus status) {
    MealOrder o = new MealOrder();
    o.setId(id);
    o.setMenuItem(item);
    o.setCompanyName("Company " + id);
    o.setDeliveryDate(date);
    o.setQuantity(qty);
    o.setUnitPrice(item.getUnitPrice());
    o.setBaseAmount(baseAmount);
    o.setAddedAmount(addedAmount);
    o.setStatus(status);
    return o;
  }

  @Test
  void calculateServiceFee_roundingUpAndCapAndLateWaiver() {
    assertEquals(68000, MealOrderService.calculateServiceFee(1350000, 0));
    assertEquals(62000, MealOrderService.calculateServiceFee(1224000, 0));
    assertEquals(150000, MealOrderService.calculateServiceFee(3200000, 0));
    assertEquals(68000, MealOrderService.calculateServiceFee(1350000, 29));
    assertEquals(0, MealOrderService.calculateServiceFee(1350000, 30));
  }

  @Test
  void calculateVatAmount_halfUpAt500() {
    assertEquals(113000, MealOrderService.calculateVatAmount(1350000, 68000));
    assertEquals(101000, MealOrderService.calculateVatAmount(1200000, 60000));
  }

  @Test
  void deliverOrder_onTimeToday_computesFeesAndMarksDelivered() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    MealOrder o1 = order(1L, item1, LocalDate.of(2026, 12, 16), 30, 1350000, 0, OrderStatus.CONFIRMED);
    when(mealOrderRepository.findById(1L)).thenReturn(Optional.of(o1));
    when(mealOrderRepository.save(any(MealOrder.class))).thenAnswer(inv -> inv.getArgument(0));

    MealOrder delivered = service.deliverOrder(1L, null);
    assertEquals(OrderStatus.DELIVERED, delivered.getStatus());
    assertEquals(LocalDate.of(2026, 12, 16), delivered.getDeliveredDate());
    assertEquals(0, delivered.getLateMinutes());
    assertEquals(68000, delivered.getServiceFee());
    assertEquals(113000, delivered.getVatAmount());
    assertEquals(1531000, delivered.getTotalAmount());
  }

  @Test
  void deliverOrder_invalidCases_throw400_404_409() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    MealOrder pending = order(2L, item1, LocalDate.of(2026, 12, 16), 20, 1000000, 0, OrderStatus.PENDING);
    MealOrder tomorrow = order(3L, item1, LocalDate.of(2026, 12, 17), 25, 1375000, 0, OrderStatus.CONFIRMED);

    when(mealOrderRepository.findById(2L)).thenReturn(Optional.of(pending));
    when(mealOrderRepository.findById(3L)).thenReturn(Optional.of(tomorrow));
    when(mealOrderRepository.findById(999L)).thenReturn(Optional.empty());

    assertEquals(HttpStatus.BAD_REQUEST,
        assertThrows(ApiException.class, () -> service.deliverOrder(1L, -5)).getStatus());
    assertEquals(HttpStatus.NOT_FOUND,
        assertThrows(ApiException.class, () -> service.deliverOrder(999L, 0)).getStatus());
    assertEquals(HttpStatus.CONFLICT,
        assertThrows(ApiException.class, () -> service.deliverOrder(2L, 0)).getStatus());
    assertEquals(HttpStatus.CONFLICT,
        assertThrows(ApiException.class, () -> service.deliverOrder(3L, 0)).getStatus());
  }

  @Test
  void getDailyReport_sample20261215_andHalfUpRounding() {
    MenuItem m1 = menuItem(1L, 45000, 60);
    MenuItem m2 = menuItem(2L, 50000, 50);
    MenuItem m3 = menuItem(3L, 55000, 40);
    MenuItem m4 = menuItem(4L, 40000, 30);
    MenuItem m5 = menuItem(5L, 48000, 40);
    MenuItem m6 = menuItem(6L, 52000, 30); // sum = 250
    when(menuItemRepository.findAllByOrderByIdAsc()).thenReturn(List.of(m1, m2, m3, m4, m5, m6));

    LocalDate d15 = LocalDate.of(2026, 12, 15);
    MealOrder o12 = order(12L, m1, d15, 35, 1575000, 0, OrderStatus.DELIVERED); o12.setTotalAmount(1786000);
    MealOrder o13 = order(13L, m2, d15, 28, 1400000, 0, OrderStatus.DELIVERED); o13.setTotalAmount(1512000);
    MealOrder o14 = order(14L, m3, d15, 22, 550000, 649000, OrderStatus.DELIVERED); o14.setTotalAmount(1360000);
    MealOrder o15 = order(15L, m6, d15, 10, 520000, 0, OrderStatus.CANCELLED);
    MealOrder o16 = order(16L, m4, d15, 15, 600000, 0, OrderStatus.DELIVERED); o16.setTotalAmount(680000);
    when(mealOrderRepository.findAllByOrderByIdAsc()).thenReturn(List.of(o12, o13, o14, o15, o16));

    Map<String, Object> report = service.getDailyReport("2026-12-15");
    assertEquals(4, report.get("deliveredOrders"));
    assertEquals(100, report.get("deliveredBoxes"));
    assertEquals(250, report.get("totalDailyLimit"));
    assertEquals(40, report.get("fillRatePercent"));
    assertEquals(5338000, report.get("revenue"));
  }

  @Test
  void getDailyReport_invalidOrMissingDate_throws400() {
    assertEquals(HttpStatus.BAD_REQUEST,
        assertThrows(ApiException.class, () -> service.getDailyReport(null)).getStatus());
    assertEquals(HttpStatus.BAD_REQUEST,
        assertThrows(ApiException.class, () -> service.getDailyReport("2026-13-01")).getStatus());
  }
}
