# Đặc tả nghiệp vụ CateringBox (`cateringbox-order`)

## 1. Quy ước nền
- `TODAY` đọc từ biến `CATERINGBOX_TODAY` (mặc định `2026-12-16`).
- Đơn giữ suất: `PENDING`, `CONFIRMED`, `DELIVERED`. Đơn `CANCELLED` không giữ suất.
- `remainingBoxes(menuItem, deliveryDate) = menuItem.dailyLimit - sum(quantity của các đơn giữ suất cùng menuItem và deliveryDate)`, tối thiểu bằng `0` khi hiển thị (không âm).
- Toàn bộ số tiền tính bằng số nguyên VND.

---

## 2. Mục 4.1: Sửa lỗi tạo đơn, lọc theo ngày giao và xác nhận đơn

### 2.1. Sửa lỗi tạo đơn (`POST /api/orders`)
- Giữ nguyên kiểm tra: `companyName` không rỗng, `menuItemId` tồn tại (`404`), `deliveryDate` hợp lệ `YYYY-MM-DD` (`400`) và `deliveryDate > TODAY` (`400`), `quantity >= 5` (`400`).
- **Bổ sung kiểm tra số suất còn lại:** nếu `quantity > remainingBoxes(menuItem, deliveryDate)` → trả về `409 Conflict`. Nếu `quantity == remainingBoxes` → tạo đơn thành công (`201 Created`).

### 2.2. Lọc đơn theo ngày giao (`GET /api/orders?status=...&date=...`)
- Tham số `date` (tùy chọn, `YYYY-MM-DD`): nếu có và không hợp lệ (ví dụ `2026-13-01`) → `400 Bad Request`.
- Trả về danh sách đơn sắp xếp tăng dần theo `id`, thỏa mãn đồng thời cả `status` (nếu có) và `date` (nếu có).
- Giao diện React: thêm ô `<input type="date" />` lọc theo ngày giao (có nút/cách xóa lọc ngày để xem tất cả).

### 2.3. Xác nhận đơn (`POST /api/orders/{id}/confirm`)
- Không tìm thấy đơn → `404 Not Found`.
- Chỉ xác nhận được đơn ở trạng thái `PENDING`. Trạng thái khác → `409 Conflict`.
- Nếu `deliveryDate < TODAY` → `409 Conflict`. Nếu `deliveryDate == TODAY` hoặc sau `TODAY` → hợp lệ.
- Cập nhật `status = CONFIRMED`, trả về `200 OK` với `{ "order": ... }`.
- Giao diện React: hiển thị nút **Xác nhận** cho đơn `PENDING` (hoặc disable/ẩn hợp lý theo trạng thái).

---

## 3. Mục 4.2: Tăng số suất có tính phí và lưu lịch sử

### 3.1. Bảng lịch sử MySQL (`quantity_change_logs`)
- Các cột: `id` (BIGINT PK), `order_id` (BIGINT NOT NULL), `old_quantity` (INT NOT NULL), `new_quantity` (INT NOT NULL), `added_boxes` (INT NOT NULL), `fee` (INT NOT NULL), `created_at` (DATE NOT NULL).

### 3.2. API xem chi tiết & lịch sử (`GET /api/orders/{id}`)
- Không tìm thấy đơn → `404 Not Found`.
- Trả về `200 OK`: `{ "order": ..., "history": [ ... ] }` (danh sách lịch sử sắp xếp tăng dần theo `id`).

### 3.3. API tăng suất (`POST /api/orders/{id}/quantity`)
- Body: `{ "newQuantity": <int> }`.
- Kiểm tra đầu vào `400 Bad Request`: thiếu `newQuantity`, hoặc `newQuantity <= order.quantity`, hoặc `addedBoxes = newQuantity - order.quantity > 30`.
- Kiểm tra tồn tại: không tìm thấy đơn → `404 Not Found`.
- Kiểm tra nghiệp vụ `409 Conflict`:
  - `order.status` không phải `PENDING` hoặc `CONFIRMED` (`DELIVERED` / `CANCELLED` → `409`).
  - `deliveryDate <= TODAY` (đã tới hoặc qua ngày giao) → `409`.
  - `deliveryDate == TODAY + 1` (đã qua giờ chốt bếp) → `409` (theo quyết định ở Mục 4.2 bên dưới).
  - `order.modifyCount >= 2` (đã tăng đủ 2 lần) → `409`.
  - `addedBoxes > remainingBoxes(order.menuItem, order.deliveryDate)` → `409` (đơn giữ nguyên). Nếu `addedBoxes == remainingBoxes` → hợp lệ.
- Công thức phí tăng suất (tính riêng cho mỗi lần theo `order.unitPrice`):
  - Suất thêm thứ 1..10: `100% * unitPrice`.
  - Từ suất thêm thứ 11 trở đi: `90% * unitPrice` (với đơn giá chia hết cho 10, hoặc làm tròn gần nhất nếu lẻ).
  - `fee = fullBoxes * unitPrice + Math.round(discountedBoxes * unitPrice * 0.9)`.
- Cập nhật: `quantity = newQuantity`, `modifyCount += 1`, `addedAmount += fee`, lưu bản ghi vào `quantity_change_logs` với `createdAt = TODAY`.
- Phản hồi `200 OK`: `{ "order": ..., "fee": fee, "history": [...] }`.
- Giao diện React: nút **Tăng suất** (nhập số suất mới) và khu vực/nút xem **Lịch sử tăng suất** của từng đơn (tải lại trang vẫn còn).

---

## 4. Mục 4.3: Giao đơn, tính phí dịch vụ, VAT, báo cáo và quy tắc tự quyết

### 4.1. Giao đơn (`POST /api/orders/{id}/deliver`)
- Body (tùy chọn): `{ "lateMinutes": <int> }` (không gửi hoặc `null` → mặc định `0`).
- Kiểm tra đầu vào `400 Bad Request`: `lateMinutes` không phải số nguyên hoặc `lateMinutes < 0`.
- Kiểm tra tồn tại: không tìm thấy đơn → `404 Not Found`.
- Kiểm tra nghiệp vụ `409 Conflict`:
  - `order.status != CONFIRMED` → `409`.
  - `!order.deliveryDate.equals(TODAY)` → `409`.
- Công thức tính tiền:
  - `subtotal = order.baseAmount + order.addedAmount`.
  - `serviceFee`:
    - Nếu `lateMinutes >= 30`: `serviceFee = 0`.
    - Nếu `0 <= lateMinutes <= 29`: `5% * subtotal` làm tròn **lên** đến hàng nghìn (`((subtotal * 5L + 99_999L) / 100_000L) * 1000L`), tối đa `150_000`.
  - `vatAmount`: `8% * (subtotal + serviceFee)` làm tròn đến hàng nghìn gần nhất (phần lẻ từ `500` trở lên làm tròn lên: `(((subtotal + serviceFee) * 8L + 50_000L) / 100_000L) * 1000L`).
  - `totalAmount = subtotal + serviceFee + vatAmount`.
- Cập nhật: `lateMinutes`, `serviceFee`, `vatAmount`, `totalAmount`, `status = DELIVERED`, `deliveredDate = TODAY`.
- Phản hồi `200 OK`: `{ "order": ... }`.
- Sau khi `DELIVERED`, mọi thao tác xác nhận hoặc tăng suất trên đơn đó đều trả `409 Conflict`.

### 4.2. Quy tắc tự quyết: Tăng suất cho đơn giao ngày mai (`deliveryDate == TODAY + 1`, đã qua giờ chốt bếp)
- **Câu hỏi:** Bếp chốt số suất ngày giao `D` lúc 15:00 ngày `D - 1`. Với đơn giao ngày mai (`deliveryDate == TODAY + 1`, tức `2026-12-17` khi `TODAY = 2026-12-16`), hệ thống có cho phép tăng suất hay không? Nếu cho phép thì điều kiện hoặc phụ phí là gì?
- **Quyết định:** **Không cho phép tăng suất** đối với đơn có `deliveryDate <= TODAY + 1` (trả về `409 Conflict` với thông báo `"Past kitchen cutoff time; cannot add boxes for tomorrow or today"`).
- **Lý do:**
  1. Bếp công nghiệp đã chốt nguyên liệu và kế hoạch nấu cho ngày mai từ 15:00 hôm nay; tăng suất sau giờ chốt gây thiếu nguyên liệu hoặc trễ giờ giao hàng loạt.
  2. Quy tắc nền nêu rõ giờ chốt bếp chỉ ảnh hưởng đến việc tăng suất (mục 4.3), nên chặn tăng suất sau giờ chốt phản ánh đúng ý nghĩa vận hành của mốc thời gian này.
- **Ca kiểm chứng:** Với `TODAY = 2026-12-16`, đơn `#3` (`deliveryDate = 2026-12-17`, `status = CONFIRMED`, `quantity = 25`), gọi `POST /api/orders/3/quantity` với `{"newQuantity": 28}` → trả về `409 Conflict`, số suất đơn `#3` giữ nguyên là `25`.

### 4.3. Báo cáo theo ngày giao (`GET /api/orders/report?date=YYYY-MM-DD`)
- Thiếu `date` hoặc `date` sai định dạng/không hợp lệ → `400 Bad Request`.
- Lọc các đơn có `status == DELIVERED` và `deliveryDate == date`.
- Tính:
  - `deliveredOrders`: số đơn đã giao.
  - `deliveredBoxes`: tổng `quantity` của các đơn đó.
  - `totalDailyLimit`: tổng `dailyLimit` của tất cả món trong `menu_items`.
  - `fillRatePercent`: `(deliveredBoxes * 100) / totalDailyLimit`, làm tròn đến số nguyên (`0.5` làm tròn lên: `(deliveredBoxes * 200L + totalDailyLimit) / (2L * totalDailyLimit)`).
  - `revenue`: tổng `totalAmount` của các đơn đó.
- Giao diện React: có khu vực chọn ngày và xem báo cáo ngày giao.

---

## 5. Trường hợp biên & Phạm vi không làm
- **Trường hợp biên:**
  - `quantity == remainingBoxes` khi tạo đơn (`201`) và khi tăng suất (`200`).
  - Đơn `CANCELLED` không được tính vào suất đang giữ.
  - `deliveryDate == TODAY` khi xác nhận đơn (`200`) và khi giao đơn (`200`).
  - `lateMinutes == 29` (vẫn tính phí dịch vụ) vs `lateMinutes == 30` (miễn phí dịch vụ).
  - `serviceFee` chạm trần `150.000 VND`.
  - Phần lẻ VAT đúng `500 VND` và tỷ lệ lấp đầy đúng `.5%` làm tròn lên.
- **Phạm vi không làm (Non-goals):**
  - Không làm chức năng huỷ đơn (`CANCEL`), sửa/xoá món ăn, đăng nhập/phân quyền, thanh toán trực tuyến hay xuất file Excel/PDF.
  - Không sửa đổi `CATERINGBOX_TODAY` hay dữ liệu mẫu trong `database/init.sql`.
