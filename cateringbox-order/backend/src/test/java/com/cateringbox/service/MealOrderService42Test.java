package com.cateringbox.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.cateringbox.exception.ApiException;
import com.cateringbox.model.MealOrder;
import com.cateringbox.model.MenuItem;
import com.cateringbox.model.OrderStatus;
import com.cateringbox.model.QuantityChangeLog;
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
class MealOrderService42Test {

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

  private MealOrder order(Long id, MenuItem item, LocalDate date, int qty, OrderStatus status, int modifyCount) {
    MealOrder o = new MealOrder();
    o.setId(id);
    o.setMenuItem(item);
    o.setCompanyName("Company " + id);
    o.setDeliveryDate(date);
    o.setQuantity(qty);
    o.setUnitPrice(item.getUnitPrice());
    o.setBaseAmount(qty * item.getUnitPrice());
    o.setStatus(status);
    o.setModifyCount(modifyCount);
    return o;
  }

  @Test
  void calculateAddedFee_upTo10Boxes_fullPrice() {
    assertEquals(225000, MealOrderService.calculateAddedFee(45000, 5));
    assertEquals(450000, MealOrderService.calculateAddedFee(45000, 10));
  }

  @Test
  void calculateAddedFee_moreThan10Boxes_ninetyPercentFrom11th() {
    assertEquals(652500, MealOrderService.calculateAddedFee(45000, 15));
    assertEquals(649000, MealOrderService.calculateAddedFee(55000, 12));
  }

  @Test
  void changeQuantity_exactRemainingBoxes_succeedsAndLogsHistory() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    LocalDate d18 = LocalDate.of(2026, 12, 18);
    MealOrder o5 = order(5L, item1, d18, 40, OrderStatus.PENDING, 0);
    MealOrder o6 = order(6L, item1, d18, 15, OrderStatus.CONFIRMED, 0);

    when(mealOrderRepository.findById(5L)).thenReturn(Optional.of(o5));
    when(mealOrderRepository.findByMenuItemIdAndDeliveryDateAndStatusIn(eq(1L), eq(d18), any()))
        .thenReturn(List.of(o5, o6));
    when(mealOrderRepository.save(any(MealOrder.class))).thenAnswer(inv -> inv.getArgument(0));
    when(quantityChangeLogRepository.save(any(QuantityChangeLog.class)))
        .thenAnswer(inv -> inv.getArgument(0));
    when(quantityChangeLogRepository.findByOrderIdOrderByIdAsc(5L))
        .thenReturn(List.of(new QuantityChangeLog()));

    Map<String, Object> result = service.changeQuantity(5L, 45);
    MealOrder updated = (MealOrder) result.get("order");
    assertEquals(45, updated.getQuantity());
    assertEquals(1, updated.getModifyCount());
    assertEquals(225000, updated.getAddedAmount());
    assertEquals(225000, result.get("fee"));
    assertEquals(60, item1.getDailyLimit());
    verify(quantityChangeLogRepository).save(any(QuantityChangeLog.class));
  }

  @Test
  void changeQuantity_exceedsRemainingBoxes_throws409AndKeepsOrderUnchanged() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    LocalDate d18 = LocalDate.of(2026, 12, 18);
    MealOrder o5 = order(5L, item1, d18, 40, OrderStatus.PENDING, 0);
    MealOrder o6 = order(6L, item1, d18, 15, OrderStatus.CONFIRMED, 0);

    when(mealOrderRepository.findById(5L)).thenReturn(Optional.of(o5));
    when(mealOrderRepository.findByMenuItemIdAndDeliveryDateAndStatusIn(eq(1L), eq(d18), any()))
        .thenReturn(List.of(o5, o6));

    ApiException ex = assertThrows(ApiException.class, () -> service.changeQuantity(5L, 46));
    assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    assertEquals(40, o5.getQuantity());
    verify(mealOrderRepository, never()).save(any());
  }

  @Test
  void changeQuantity_thirdTime_throws409() {
    MenuItem item6 = menuItem(6L, 52000, 30);
    MealOrder o9 = order(9L, item6, LocalDate.of(2026, 12, 20), 18, OrderStatus.PENDING, 2);
    when(mealOrderRepository.findById(9L)).thenReturn(Optional.of(o9));

    ApiException ex = assertThrows(ApiException.class, () -> service.changeQuantity(9L, 20));
    assertEquals(HttpStatus.CONFLICT, ex.getStatus());
  }

  @Test
  void changeQuantity_invalidInputs_throw400() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    MealOrder o5 = order(5L, item1, LocalDate.of(2026, 12, 18), 40, OrderStatus.PENDING, 0);
    when(mealOrderRepository.findById(5L)).thenReturn(Optional.of(o5));

    assertEquals(HttpStatus.BAD_REQUEST,
        assertThrows(ApiException.class, () -> service.changeQuantity(5L, null)).getStatus());
    assertEquals(HttpStatus.BAD_REQUEST,
        assertThrows(ApiException.class, () -> service.changeQuantity(5L, 40)).getStatus());
    assertEquals(HttpStatus.BAD_REQUEST,
        assertThrows(ApiException.class, () -> service.changeQuantity(5L, 71)).getStatus());
  }

  @Test
  void changeQuantity_deliveredOrTodayOrTomorrow_throws409() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    MealOrder delivered = order(11L, item1, LocalDate.of(2026, 12, 19), 20, OrderStatus.DELIVERED, 0);
    MealOrder todayOrder = order(1L, item1, LocalDate.of(2026, 12, 16), 30, OrderStatus.CONFIRMED, 0);
    MealOrder tomorrowOrder = order(3L, item1, LocalDate.of(2026, 12, 17), 25, OrderStatus.CONFIRMED, 0);

    when(mealOrderRepository.findById(11L)).thenReturn(Optional.of(delivered));
    when(mealOrderRepository.findById(1L)).thenReturn(Optional.of(todayOrder));
    when(mealOrderRepository.findById(3L)).thenReturn(Optional.of(tomorrowOrder));

    assertEquals(HttpStatus.CONFLICT,
        assertThrows(ApiException.class, () -> service.changeQuantity(11L, 25)).getStatus());
    assertEquals(HttpStatus.CONFLICT,
        assertThrows(ApiException.class, () -> service.changeQuantity(1L, 35)).getStatus());
    assertEquals(HttpStatus.CONFLICT,
        assertThrows(ApiException.class, () -> service.changeQuantity(3L, 28)).getStatus());
  }

  @Test
  void getOrderDetail_notFound_throws404() {
    when(mealOrderRepository.findById(999L)).thenReturn(Optional.empty());
    ApiException ex = assertThrows(ApiException.class, () -> service.getOrderDetail(999L));
    assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
  }
}
