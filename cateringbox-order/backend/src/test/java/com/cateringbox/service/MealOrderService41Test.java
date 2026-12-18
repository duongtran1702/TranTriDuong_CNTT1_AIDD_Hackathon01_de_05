package com.cateringbox.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.cateringbox.dto.CreateOrderRequest;
import com.cateringbox.exception.ApiException;
import com.cateringbox.model.MealOrder;
import com.cateringbox.model.MenuItem;
import com.cateringbox.model.OrderStatus;
import com.cateringbox.repository.MealOrderRepository;
import com.cateringbox.repository.MenuItemRepository;
import com.cateringbox.repository.QuantityChangeLogRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class MealOrderService41Test {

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
    item.setName("Test Item " + id);
    item.setUnitPrice(unitPrice);
    item.setDailyLimit(dailyLimit);
    return item;
  }

  private MealOrder order(Long id, MenuItem item, LocalDate date, int qty, OrderStatus status) {
    MealOrder o = new MealOrder();
    o.setId(id);
    o.setMenuItem(item);
    o.setCompanyName("Company " + id);
    o.setDeliveryDate(date);
    o.setQuantity(qty);
    o.setUnitPrice(item.getUnitPrice());
    o.setBaseAmount(qty * item.getUnitPrice());
    o.setStatus(status);
    return o;
  }

  @Test
  void createOrder_exceedsRemainingBoxes_throws409() {
    MenuItem item4 = menuItem(4L, 40000, 30);
    LocalDate date = LocalDate.of(2026, 12, 19);
    when(menuItemRepository.findById(4L)).thenReturn(Optional.of(item4));
    when(mealOrderRepository.findByMenuItemIdAndDeliveryDateAndStatusIn(eq(4L), eq(date), any()))
        .thenReturn(List.of(order(4L, item4, date, 25, OrderStatus.PENDING)));

    CreateOrderRequest req = new CreateOrderRequest();
    req.setMenuItemId(4L);
    req.setCompanyName("Cong ty ABC");
    req.setDeliveryDate("2026-12-19");
    req.setQuantity(10);

    ApiException ex = assertThrows(ApiException.class, () -> service.createOrder(req));
    assertEquals(HttpStatus.CONFLICT, ex.getStatus());
  }

  @Test
  void createOrder_equalsRemainingBoxes_succeeds() {
    MenuItem item4 = menuItem(4L, 40000, 30);
    LocalDate date = LocalDate.of(2026, 12, 19);
    when(menuItemRepository.findById(4L)).thenReturn(Optional.of(item4));
    when(mealOrderRepository.findByMenuItemIdAndDeliveryDateAndStatusIn(eq(4L), eq(date), any()))
        .thenReturn(List.of(order(4L, item4, date, 25, OrderStatus.PENDING)));
    when(mealOrderRepository.save(any(MealOrder.class))).thenAnswer(inv -> inv.getArgument(0));

    CreateOrderRequest req = new CreateOrderRequest();
    req.setMenuItemId(4L);
    req.setCompanyName("Cong ty Vua Du");
    req.setDeliveryDate("2026-12-19");
    req.setQuantity(5);

    MealOrder created = service.createOrder(req);
    assertEquals(5, created.getQuantity());
    assertEquals(200000, created.getBaseAmount());
    assertEquals(OrderStatus.PENDING, created.getStatus());
    assertEquals(30, item4.getDailyLimit());
  }

  @Test
  void listOrders_filterByDateAndStatus_returnsIntersection() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    LocalDate d18 = LocalDate.of(2026, 12, 18);
    LocalDate d19 = LocalDate.of(2026, 12, 19);
    when(mealOrderRepository.findAllByOrderByIdAsc()).thenReturn(List.of(
        order(5L, item1, d18, 40, OrderStatus.PENDING),
        order(6L, item1, d18, 15, OrderStatus.CONFIRMED),
        order(7L, item1, d18, 20, OrderStatus.PENDING),
        order(8L, item1, d18, 12, OrderStatus.CANCELLED),
        order(9L, item1, d19, 10, OrderStatus.PENDING)
    ));

    List<MealOrder> filtered = service.listOrders("PENDING", "2026-12-18");
    assertEquals(List.of(5L, 7L), filtered.stream().map(MealOrder::getId).toList());
  }

  @Test
  void listOrders_invalidDate_throws400() {
    ApiException ex = assertThrows(ApiException.class, () -> service.listOrders("", "2026-13-01"));
    assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
  }

  @Test
  void confirmOrder_pendingToday_succeeds() {
    MenuItem item2 = menuItem(2L, 50000, 50);
    MealOrder o = order(2L, item2, LocalDate.of(2026, 12, 16), 20, OrderStatus.PENDING);
    when(mealOrderRepository.findById(2L)).thenReturn(Optional.of(o));
    when(mealOrderRepository.save(any(MealOrder.class))).thenAnswer(inv -> inv.getArgument(0));

    MealOrder confirmed = service.confirmOrder(2L);
    assertEquals(OrderStatus.CONFIRMED, confirmed.getStatus());
  }

  @Test
  void confirmOrder_pastDate_throws409() {
    MenuItem item2 = menuItem(2L, 50000, 50);
    MealOrder o = order(99L, item2, LocalDate.of(2026, 12, 15), 10, OrderStatus.PENDING);
    when(mealOrderRepository.findById(99L)).thenReturn(Optional.of(o));

    ApiException ex = assertThrows(ApiException.class, () -> service.confirmOrder(99L));
    assertEquals(HttpStatus.CONFLICT, ex.getStatus());
  }

  @Test
  void confirmOrder_notPending_throws409() {
    MenuItem item1 = menuItem(1L, 45000, 60);
    MealOrder o = order(1L, item1, LocalDate.of(2026, 12, 16), 30, OrderStatus.CONFIRMED);
    when(mealOrderRepository.findById(1L)).thenReturn(Optional.of(o));

    ApiException ex = assertThrows(ApiException.class, () -> service.confirmOrder(1L));
    assertEquals(HttpStatus.CONFLICT, ex.getStatus());
  }

  @Test
  void confirmOrder_notFound_throws404() {
    when(mealOrderRepository.findById(999L)).thenReturn(Optional.empty());

    ApiException ex = assertThrows(ApiException.class, () -> service.confirmOrder(999L));
    assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
  }
}
