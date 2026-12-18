package com.cateringbox.service;

import com.cateringbox.dto.CreateOrderRequest;
import com.cateringbox.exception.ApiException;
import com.cateringbox.model.MealOrder;
import com.cateringbox.model.MenuItem;
import com.cateringbox.model.OrderStatus;
import com.cateringbox.model.QuantityChangeLog;
import com.cateringbox.repository.MealOrderRepository;
import com.cateringbox.repository.MenuItemRepository;
import com.cateringbox.repository.QuantityChangeLogRepository;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MealOrderService {
  public static final int MIN_ORDER_QUANTITY = 5;
  public static final int MAX_MODIFY_COUNT = 2;
  public static final int MAX_ADDED_BOXES = 30;
  public static final int FULL_PRICE_ADDED_BOXES = 10;
  public static final int MAX_SERVICE_FEE = 150_000;
  public static final int LATE_FEE_WAIVER_MINUTES = 30;
  private static final List<OrderStatus> HOLDING_STATUSES =
      List.of(OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.DELIVERED);

  private final MealOrderRepository mealOrderRepository;
  private final MenuItemRepository menuItemRepository;
  private final QuantityChangeLogRepository quantityChangeLogRepository;
  private final String configuredToday;

  public MealOrderService(
      MealOrderRepository mealOrderRepository,
      MenuItemRepository menuItemRepository,
      QuantityChangeLogRepository quantityChangeLogRepository,
      @Value("${cateringbox.today:2026-12-16}") String configuredToday) {
    this.mealOrderRepository = mealOrderRepository;
    this.menuItemRepository = menuItemRepository;
    this.quantityChangeLogRepository = quantityChangeLogRepository;
    this.configuredToday = configuredToday;
  }

  public LocalDate getToday() {
    return LocalDate.parse(configuredToday);
  }

  public LocalDate parseStrictDate(String rawDate, String fieldName) {
    if (rawDate == null || !rawDate.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " must be a valid YYYY-MM-DD date");
    }
    try {
      return LocalDate.parse(rawDate);
    } catch (DateTimeParseException ex) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " is not a valid calendar date");
    }
  }

  public List<MenuItem> listMenuItems() {
    return menuItemRepository.findAllByOrderByIdAsc();
  }

  public List<MealOrder> listOrders(String statusFilter, String dateFilter) {
    OrderStatus status = null;
    if (statusFilter != null && !statusFilter.isEmpty()) {
      try {
        status = OrderStatus.valueOf(statusFilter);
      } catch (IllegalArgumentException ex) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status filter");
      }
    }
    LocalDate date = null;
    if (dateFilter != null && !dateFilter.isEmpty()) {
      date = parseStrictDate(dateFilter, "date");
    }

    List<MealOrder> orders = mealOrderRepository.findAllByOrderByIdAsc();
    if (status != null) {
      final OrderStatus targetStatus = status;
      orders = orders.stream().filter(o -> o.getStatus() == targetStatus).toList();
    }
    if (date != null) {
      final LocalDate targetDate = date;
      orders = orders.stream().filter(o -> targetDate.equals(o.getDeliveryDate())).toList();
    }
    return orders;
  }

  private MealOrder findOrder(Long orderId) {
    return mealOrderRepository.findById(orderId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found"));
  }

  private int remainingBoxes(MenuItem menuItem, LocalDate deliveryDate) {
    int usedBoxes = mealOrderRepository
        .findByMenuItemIdAndDeliveryDateAndStatusIn(menuItem.getId(), deliveryDate, HOLDING_STATUSES)
        .stream()
        .mapToInt(MealOrder::getQuantity)
        .sum();
    return Math.max(0, menuItem.getDailyLimit() - usedBoxes);
  }

  public MealOrder createOrder(CreateOrderRequest request) {
    if (request == null || request.getCompanyName() == null || request.getCompanyName().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "companyName is required");
    }
    if (request.getMenuItemId() == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "menuItemId is required");
    }
    MenuItem menuItem = menuItemRepository.findById(request.getMenuItemId())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Menu item not found"));
    LocalDate deliveryDate = parseStrictDate(request.getDeliveryDate(), "deliveryDate");
    if (!deliveryDate.isAfter(getToday())) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "deliveryDate must be after today");
    }
    Integer quantity = request.getQuantity();
    if (quantity == null || quantity < MIN_ORDER_QUANTITY) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "quantity must be a whole number >= 5");
    }
    if (quantity > remainingBoxes(menuItem, deliveryDate)) {
      throw new ApiException(HttpStatus.CONFLICT, "Not enough boxes left for this menu item on that day");
    }

    MealOrder order = new MealOrder();
    order.setMenuItem(menuItem);
    order.setCompanyName(request.getCompanyName().trim());
    order.setDeliveryDate(deliveryDate);
    order.setQuantity(quantity);
    order.setUnitPrice(menuItem.getUnitPrice());
    order.setBaseAmount(quantity * menuItem.getUnitPrice());
    order.setStatus(OrderStatus.PENDING);
    return mealOrderRepository.save(order);
  }

  public MealOrder confirmOrder(Long orderId) {
    MealOrder order = findOrder(orderId);
    if (order.getStatus() != OrderStatus.PENDING) {
      throw new ApiException(HttpStatus.CONFLICT, "Only PENDING orders can be confirmed");
    }
    if (order.getDeliveryDate().isBefore(getToday())) {
      throw new ApiException(HttpStatus.CONFLICT, "The delivery date has passed");
    }
    order.setStatus(OrderStatus.CONFIRMED);
    return mealOrderRepository.save(order);
  }

  /** Added boxes 1-10 cost 100% of unitPrice; from the 11th added box 90% of unitPrice. */
  public static int calculateAddedFee(int unitPrice, int addedBoxes) {
    int fullPriceBoxes = Math.min(addedBoxes, FULL_PRICE_ADDED_BOXES);
    int discountedBoxes = Math.max(addedBoxes - FULL_PRICE_ADDED_BOXES, 0);
    return unitPrice * fullPriceBoxes + (int) Math.round(unitPrice * 0.9 * discountedBoxes);
  }

  public Map<String, Object> getOrderDetail(Long orderId) {
    MealOrder order = findOrder(orderId);
    List<QuantityChangeLog> history = quantityChangeLogRepository.findByOrderIdOrderByIdAsc(orderId);
    return Map.of("order", order, "history", history);
  }

  @Transactional
  public Map<String, Object> changeQuantity(Long orderId, Integer newQuantity) {
    if (newQuantity == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "newQuantity is required");
    }
    MealOrder order = findOrder(orderId);
    if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.CONFIRMED) {
      throw new ApiException(HttpStatus.CONFLICT, "Only PENDING or CONFIRMED orders can be changed");
    }
    int oldQuantity = order.getQuantity();
    if (newQuantity <= oldQuantity) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "newQuantity must be greater than the current quantity");
    }
    int addedBoxes = newQuantity - oldQuantity;
    if (addedBoxes > MAX_ADDED_BOXES) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "One change adds at most 30 boxes");
    }
    LocalDate today = getToday();
    if (!order.getDeliveryDate().isAfter(today)) {
      throw new ApiException(HttpStatus.CONFLICT, "The delivery day has come; boxes can no longer be added");
    }
    if (!order.getDeliveryDate().isAfter(today.plusDays(1))) {
      throw new ApiException(
          HttpStatus.CONFLICT, "Past kitchen cutoff time; cannot add boxes for tomorrow or today");
    }
    if (order.getModifyCount() >= MAX_MODIFY_COUNT) {
      throw new ApiException(HttpStatus.CONFLICT, "Maximum change limit (2) reached");
    }
    if (addedBoxes > remainingBoxes(order.getMenuItem(), order.getDeliveryDate())) {
      throw new ApiException(HttpStatus.CONFLICT, "Not enough boxes left for this menu item on that day");
    }

    int fee = calculateAddedFee(order.getUnitPrice(), addedBoxes);
    order.setQuantity(newQuantity);
    order.setModifyCount(order.getModifyCount() + 1);
    order.setAddedAmount(order.getAddedAmount() + fee);
    MealOrder saved = mealOrderRepository.save(order);

    QuantityChangeLog log = new QuantityChangeLog();
    log.setOrderId(orderId);
    log.setOldQuantity(oldQuantity);
    log.setNewQuantity(newQuantity);
    log.setAddedBoxes(addedBoxes);
    log.setFee(fee);
    log.setCreatedAt(today);
    quantityChangeLogRepository.save(log);

    List<QuantityChangeLog> history = quantityChangeLogRepository.findByOrderIdOrderByIdAsc(orderId);
    return Map.of("order", saved, "fee", fee, "history", history);
  }

  /** Service fee = 5% of subtotal rounded UP to 1,000 VND, capped at 150,000; 0 if late >= 30m. */
  public static int calculateServiceFee(long subtotal, int lateMinutes) {
    if (lateMinutes >= LATE_FEE_WAIVER_MINUTES) {
      return 0;
    }
    long roundedUp = ((subtotal * 5L + 99_999L) / 100_000L) * 1000L;
    return (int) Math.min(roundedUp, MAX_SERVICE_FEE);
  }

  /** VAT = 8% of (subtotal + serviceFee) rounded to nearest 1,000 VND (half up at 500). */
  public static int calculateVatAmount(long subtotal, int serviceFee) {
    long taxable = subtotal + serviceFee;
    return (int) (((taxable * 8L + 50_000L) / 100_000L) * 1000L);
  }

  public MealOrder deliverOrder(Long orderId, Integer lateMinutesInput) {
    int lateMinutes = lateMinutesInput != null ? lateMinutesInput : 0;
    if (lateMinutes < 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "lateMinutes must be an integer >= 0");
    }
    MealOrder order = findOrder(orderId);
    if (order.getStatus() != OrderStatus.CONFIRMED) {
      throw new ApiException(HttpStatus.CONFLICT, "Only CONFIRMED orders can be delivered");
    }
    LocalDate today = getToday();
    if (!today.equals(order.getDeliveryDate())) {
      throw new ApiException(HttpStatus.CONFLICT, "Orders can only be delivered on their deliveryDate");
    }

    long subtotal = (long) order.getBaseAmount() + order.getAddedAmount();
    int serviceFee = calculateServiceFee(subtotal, lateMinutes);
    int vatAmount = calculateVatAmount(subtotal, serviceFee);
    int totalAmount = (int) (subtotal + serviceFee + vatAmount);

    order.setLateMinutes(lateMinutes);
    order.setServiceFee(serviceFee);
    order.setVatAmount(vatAmount);
    order.setTotalAmount(totalAmount);
    order.setStatus(OrderStatus.DELIVERED);
    order.setDeliveredDate(today);
    return mealOrderRepository.save(order);
  }

  public Map<String, Object> getDailyReport(String dateParam) {
    LocalDate targetDate = parseStrictDate(dateParam, "date");
    List<MealOrder> delivered = mealOrderRepository.findAllByOrderByIdAsc().stream()
        .filter(o -> o.getStatus() == OrderStatus.DELIVERED && targetDate.equals(o.getDeliveryDate()))
        .toList();

    int deliveredOrders = delivered.size();
    int deliveredBoxes = delivered.stream().mapToInt(MealOrder::getQuantity).sum();
    int totalDailyLimit = menuItemRepository.findAllByOrderByIdAsc().stream()
        .mapToInt(MenuItem::getDailyLimit)
        .sum();
    int fillRatePercent = totalDailyLimit > 0
        ? (int) ((deliveredBoxes * 200L + totalDailyLimit) / (2L * totalDailyLimit))
        : 0;
    int revenue = delivered.stream().mapToInt(MealOrder::getTotalAmount).sum();

    return Map.of(
        "date", targetDate.toString(),
        "deliveredOrders", deliveredOrders,
        "deliveredBoxes", deliveredBoxes,
        "totalDailyLimit", totalDailyLimit,
        "fillRatePercent", fillRatePercent,
        "revenue", revenue
    );
  }
}
