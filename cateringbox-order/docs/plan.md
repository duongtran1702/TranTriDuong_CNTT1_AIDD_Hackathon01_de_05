# Kế hoạch triển khai CateringBox (`cateringbox-order`)

## Bước 1: Chuẩn bị tài liệu & Baseline Git
- Tạo `docs/conventions.md`, `docs/spec.md`, `docs/plan.md`.
- Đảm bảo commit đầu là starter-kit chưa sửa, commit kế tiếp là bộ tài liệu chuẩn bị.
- **Cách kiểm:** `git log --oneline`, `git status` sạch, `.env` không nằm trong git.

## Bước 2: Mục 4.1 – Sửa lỗi tạo đơn, lọc ngày giao và xác nhận đơn
- **Backend:**
  - Cập nhật `MealOrderRepository`: thêm query tìm đơn theo `deliveryDate` và theo `menuItemId + deliveryDate + statusIn`.
  - Cập nhật `MealOrderService`: thêm `remainingBoxes`, chặn `createOrder` vượt suất còn lại (`409`), hỗ trợ lọc đồng thời `status` + `date` trong `listOrders` (validate `date` → `400`), thêm `confirmOrder(id)` (`404`/`409`).
  - Cập nhật `MealOrderController`: thêm `@RequestParam(required = false) String date` cho `GET /api/orders` và `POST /api/orders/{id}/confirm`.
- **Frontend:**
  - Cập nhật `ordersApi.js`: truyền `date` trong `fetchOrders`, thêm `confirmOrder(id)`.
  - Cập nhật `App.jsx`: thêm ô lọc ngày giao và nút **Xác nhận** cho đơn `PENDING`.
- **Cách kiểm:**
  - Chạy unit/integration test cho `4.1` (hoặc chạy thật với MySQL + `curl.exe` + giao diện React): tạo đơn vượt suất → `409`, bằng suất còn lại → `201`; lọc `date=2026-12-18` + `status=PENDING` → `#5, #7`; ngày sai → `400`; xác nhận đơn hợp lệ → `200`, sai trạng thái / quá ngày → `409`, không tồn tại → `404`.
  - Chạy `npm run build` ở `frontend/`. Commit tiến độ.

## Bước 3: Mục 4.2 – Tăng suất có tính phí và lưu lịch sử
- **Backend & MySQL:**
  - Tạo entity `QuantityChangeLog` (`quantity_change_logs`), `QuantityChangeLogRepository`, DTO `ChangeQuantityRequest`.
  - Cập nhật `MealOrderService`: thêm `calculateAddedFee`, `getOrderDetail(id)`, `changeQuantity(id, newQuantity)` với đầy đủ kiểm tra `400`/`404`/`409` (bao gồm chặn `deliveryDate <= TODAY + 1` theo quy tắc tự quyết).
  - Cập nhật `MealOrderController`: thêm `GET /api/orders/{id}` và `POST /api/orders/{id}/quantity`.
- **Frontend:**
  - Cập nhật `ordersApi.js`: thêm `fetchOrderDetail(id)`, `changeOrderQuantity(id, newQuantity)`.
  - Cập nhật `App.jsx`: thêm nút **Tăng suất** (nhập `newQuantity`) và phần xem lịch sử tăng suất của từng đơn.
- **Cách kiểm:**
  - Kiểm chứng thêm 1–10 suất, >= 11 suất, vượt suất còn lại (`409`), lần 3 (`409`), `newQuantity` sai (`400`), đơn đã tới ngày giao (`409`), xem lịch sử và tải lại trang vẫn còn trong MySQL.
  - Chạy `npm run build` ở `frontend/`. Commit tiến độ.

## Bước 4: Mục 4.3 – Giao đơn, tính phí dịch vụ, VAT và báo cáo ngày
- **Backend:**
  - Tạo DTO `DeliverOrderRequest` (hoặc nhận `lateMinutes` linh hoạt để bắt lỗi sai kiểu → `400`).
  - Cập nhật `MealOrderService`: thêm `deliverOrder(id, lateMinutes)` (làm tròn lên phí dịch vụ, trần `150.000`, miễn phí khi `lateMinutes >= 30`, VAT 8% làm tròn hàng nghìn gần nhất) và `getDailyReport(date)` (validate `date` → `400`, tính số đơn, số suất, tỷ lệ lấp đầy làm tròn half-up, doanh thu).
  - Cập nhật `MealOrderController`: thêm `POST /api/orders/{id}/deliver` và `GET /api/orders/report`.
- **Frontend:**
  - Cập nhật `ordersApi.js`: thêm `deliverOrder(id, lateMinutes)`, `fetchDailyReport(date)`.
  - Cập nhật `App.jsx`: thêm nút **Giao đơn** (nhập `lateMinutes`) cho đơn `CONFIRMED` giao hôm nay và khu vực **Báo cáo theo ngày**.
- **Cách kiểm:**
  - Kiểm chứng giao đúng giờ, trễ `29` phút vs `30` phút, chạm trần `150.000`, `lateMinutes` âm/sai (`400`), sai trạng thái/ngày (`409`), tăng suất sau giờ chốt bếp (`409`), báo cáo ngày `2026-12-15` (4 đơn, 100 suất, 40%, 5.338.000), tham số báo cáo sai (`400`).
  - Chạy `npm run build` ở `frontend/`. Commit tiến độ.

## Bước 5: Mục 4.4 & 4.5 – Phản biện `sample-agent.diff` và hoàn thiện bàn giao
- Phân tích 3 lỗi trong `sample-agent.diff`, ghi vào mục 5 của `submission.md`.
- Điền đầy đủ bằng chứng chạy thật, `git log --oneline`, `git diff --stat`, `git status`, `npm run build` vào `submission.md`.
- Commit hoàn tất và kiểm tra kho mã sạch.
