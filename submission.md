# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 05
- **Họ tên:**
- **Lớp:**
- **Link repository GitHub:** https://github.com/duongtran1702/TranTriDuong_CNTT1_AIDD_Hackathon01_de_05
- **Hệ điều hành:** Windows
- **Phiên bản Java, Node.js:** OpenJDK 21.0.6 (Java 17 toolchain), Node.js v24.21.0

---

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

Ghi đường dẫn các tệp quy ước dự án, đặc tả và kế hoạch trong repository (giảng viên chấm trực tiếp trên các tệp này). Ghi rõ tệp và mục chứa quyết định của bạn về trường hợp tăng suất sau giờ chốt bếp (mục 4.3):

```text
- Quy ước dự án: cateringbox-order/docs/conventions.md
- Đặc tả nghiệp vụ: cateringbox-order/docs/spec.md
  + Quyết định tự chọn về tăng suất cho đơn giao ngày mai (đã qua giờ chốt bếp):
    Xem tại cateringbox-order/docs/spec.md, Mục 4.2 ("Quy tắc tự quyết: Tăng suất cho đơn giao ngày mai (deliveryDate == TODAY + 1, đã qua giờ chốt bếp)").
    Nội dung: KHÔNG cho phép tăng suất khi deliveryDate <= TODAY + 1 (trả 409 Conflict).
- Kế hoạch triển khai: cateringbox-order/docs/plan.md
```

---

## 2. Bằng chứng chạy thật – mục 4.1 (Sửa lỗi tạo đơn, lọc theo ngày giao, xác nhận đơn)

Ghi đầu vào và kết quả chạy thật: ca thành công và ca lỗi (VD: tạo đơn vượt số suất còn lại, tạo đơn bằng đúng số suất còn lại, lọc ngày `2026-12-18` kèm trạng thái, ngày sai, xác nhận đơn đã qua ngày giao, xác nhận đơn không tồn tại).

```shell
# 1. Tạo đơn vượt số suất còn lại (món 4, 2026-12-19, còn 5 suất, đặt 10)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"menuItemId":4,"companyName":"Test Vuot","deliveryDate":"2026-12-19","quantity":10}'
# 2. Tạo đơn bằng đúng số suất còn lại (đặt 5)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"menuItemId":4,"companyName":"Test Vua Du","deliveryDate":"2026-12-19","quantity":5}'
# 3. Lọc theo ngày 2026-12-18 kèm trạng thái PENDING
curl.exe -s -w "\nHTTP:%{http_code}\n" "http://localhost:8080/api/orders?date=2026-12-18&status=PENDING"
# 4. Lọc ngày sai định dạng lịch
curl.exe -s -w "\nHTTP:%{http_code}\n" "http://localhost:8080/api/orders?date=2026-13-01"
# 5. Xác nhận đơn #2 (PENDING, giao đúng hôm nay 2026-12-16)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/2/confirm
# 6. Xác nhận đơn #11 (đã DELIVERED / qua ngày) và đơn #999 (không tồn tại)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/11/confirm
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/999/confirm
```

```text
1. {"error":"Not enough boxes left for this menu item on that day"} -> HTTP:409
2. {"order":{"id":23,...,"companyName":"Test Vua Du","deliveryDate":"2026-12-19","quantity":5,"baseAmount":200000,"status":"PENDING",...}} -> HTTP:201
3. {"orders":[{"id":5,"companyName":"Cong ty Tan Tien","deliveryDate":"2026-12-18","quantity":40,"status":"PENDING",...},{"id":7,"companyName":"Cong ty Nam Son","deliveryDate":"2026-12-18","quantity":20,"status":"PENDING",...}]} -> HTTP:200
4. {"error":"date is not a valid calendar date"} -> HTTP:400
5. {"order":{"id":2,"companyName":"Cong ty Minh Long","deliveryDate":"2026-12-16","status":"CONFIRMED",...}} -> HTTP:200
6. #11: {"error":"Only PENDING orders can be confirmed"} -> HTTP:409
   #999: {"error":"Order not found"} -> HTTP:404
```

---

## 3. Bằng chứng chạy thật – mục 4.2 (Tăng suất và lịch sử)

Ghi các ca: thêm 1–10 suất, thêm từ 11 suất, thêm vượt số suất còn lại, tăng suất lần 3, số suất mới sai, đơn đã tới ngày giao, xem lịch sử.

```shell
# 1. Thêm vượt số suất còn lại (#5 từ 40 lên 46, món 1 ngày 12-18 chỉ còn 5 suất)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/5/quantity -H "Content-Type: application/json" -d '{"newQuantity":46}'
# 2. Thêm 1-10 suất bằng đúng số còn lại (#5 từ 40 lên 45, đơn giá 45.000)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/5/quantity -H "Content-Type: application/json" -d '{"newQuantity":45}'
# 3. Thêm >= 11 suất (#21 từ 10 lên 25, thêm 15 suất, đơn giá 40.000)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/21/quantity -H "Content-Type: application/json" -d '{"newQuantity":25}'
# 4. Tăng suất lần 3 (#9 đã modifyCount = 2)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/9/quantity -H "Content-Type: application/json" -d '{"newQuantity":20}'
# 5. Số suất mới sai (#21 đang 25, gửi 20)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/21/quantity -H "Content-Type: application/json" -d '{"newQuantity":20}'
# 6. Đơn đã tới ngày giao (#1 giao 2026-12-16 = TODAY)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/1/quantity -H "Content-Type: application/json" -d '{"newQuantity":35}'
# 7. Xem chi tiết & lịch sử đơn #21
curl.exe -s -w "\nHTTP:%{http_code}\n" http://localhost:8080/api/orders/21
```

```text
1. {"error":"Not enough boxes left for this menu item on that day"} -> HTTP:409
2. {"history":[{"id":1,"orderId":5,"oldQuantity":40,"newQuantity":45,"addedBoxes":5,"fee":225000,"createdAt":"2026-12-16"}],"fee":225000,"order":{"id":5,"quantity":45,"modifyCount":1,"addedAmount":225000,...}} -> HTTP:200
3. {"history":[{"id":2,"orderId":21,"oldQuantity":10,"newQuantity":25,"addedBoxes":15,"fee":580000,"createdAt":"2026-12-16"}],"fee":580000,"order":{"id":21,"quantity":25,"modifyCount":1,"addedAmount":580000,...}} -> HTTP:200
4. {"error":"Maximum change limit (2) reached"} -> HTTP:409
5. {"error":"newQuantity must be greater than the current quantity"} -> HTTP:400
6. {"error":"The delivery day has come; boxes can no longer be added"} -> HTTP:409
7. {"order":{"id":21,"quantity":25,"addedAmount":580000,...},"history":[{"id":2,"orderId":21,"oldQuantity":10,"newQuantity":25,"addedBoxes":15,"fee":580000,"createdAt":"2026-12-16"}]} -> HTTP:200
```

---

## 4. Bằng chứng chạy thật – mục 4.3 (Giao đơn và báo cáo)

Ghi các ca: giao đúng giờ, phí dịch vụ chạm trần, giao trễ từ 30 phút, số phút trễ sai, giao đơn chưa xác nhận hoặc chưa tới ngày giao, tăng suất sau giờ chốt bếp (theo quyết định của bạn), báo cáo một ngày, báo cáo sai tham số.

```shell
# 1. Giao đúng giờ (#1: 1.350.000) -> kiểm tra luôn xác nhận/tăng suất sau DELIVERED
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/1/deliver -H "Content-Type: application/json" -d '{}'
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/1/confirm
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/1/quantity -H "Content-Type: application/json" -d '{"newQuantity":35}'
# 2. Giao trễ 30 phút (#20: 1.100.000) -> miễn phí dịch vụ
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/20/deliver -H "Content-Type: application/json" -d '{"lateMinutes":30}'
# 3. Giao đơn chưa xác nhận (#2 PENDING) -> 409; xác nhận #2 rồi giao trễ 29 phút -> vẫn tính phí dịch vụ
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/2/deliver -H "Content-Type: application/json" -d '{"lateMinutes":29}'
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/2/confirm
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/2/deliver -H "Content-Type: application/json" -d '{"lateMinutes":29}'
# 4. Giao đơn chưa tới ngày giao (#3: 2026-12-17) & số phút trễ sai (-1)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/3/deliver -H "Content-Type: application/json" -d '{"lateMinutes":0}'
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/1/deliver -H "Content-Type: application/json" -d '{"lateMinutes":-1}'
# 5. Tăng suất sau giờ chốt bếp (#3 giao ngày mai 2026-12-17 = TODAY + 1)
curl.exe -s -w "\nHTTP:%{http_code}\n" -X POST http://localhost:8080/api/orders/3/quantity -H "Content-Type: application/json" -d '{"newQuantity":28}'
# 6. Báo cáo ngày 2026-12-15 và báo cáo sai tham số
curl.exe -s -w "\nHTTP:%{http_code}\n" "http://localhost:8080/api/orders/report?date=2026-12-15"
curl.exe -s -w "\nHTTP:%{http_code}\n" "http://localhost:8080/api/orders/report?date=2026-13-01"
```

```text
1. #1 deliver: {"order":{"id":1,"status":"DELIVERED","lateMinutes":0,"serviceFee":68000,"vatAmount":113000,"totalAmount":1531000,"deliveredDate":"2026-12-16",...}} -> HTTP:200
   #1 confirm sau DELIVERED: {"error":"Only PENDING orders can be confirmed"} -> HTTP:409
   #1 quantity sau DELIVERED: {"error":"Only PENDING or CONFIRMED orders can be changed"} -> HTTP:409
   (Phí dịch vụ chạm trần 150.000 được kiểm chứng thêm trong unit test MealOrderService43Test.calculateServiceFee_roundingUpAndCapAndLateWaiver với tạm tính 3.200.000 -> 150.000)
2. #20 deliver (trễ 30p): {"order":{"id":20,"status":"DELIVERED","lateMinutes":30,"serviceFee":0,"vatAmount":88000,"totalAmount":1188000,"deliveredDate":"2026-12-16",...}} -> HTTP:200
3. #2 deliver khi PENDING: {"error":"Only CONFIRMED orders can be delivered"} -> HTTP:409
   #2 confirm -> HTTP:200 -> deliver (trễ 29p): {"order":{"id":2,"status":"DELIVERED","lateMinutes":29,"serviceFee":50000,"vatAmount":84000,"totalAmount":1134000,...}} -> HTTP:200
4. #3 deliver (2026-12-17 != TODAY): {"error":"Orders can only be delivered on their deliveryDate"} -> HTTP:409
   #1 deliver (lateMinutes = -1): {"error":"lateMinutes must be an integer >= 0"} -> HTTP:400
5. #3 tăng suất sau giờ chốt bếp: {"error":"Past kitchen cutoff time; cannot add boxes for tomorrow or today"} -> HTTP:409
6. Báo cáo 2026-12-15: {"date":"2026-12-15","deliveredOrders":4,"revenue":5338000,"fillRatePercent":40,"totalDailyLimit":250,"deliveredBoxes":100} -> HTTP:200
   Báo cáo 2026-13-01: {"error":"date is not a valid calendar date"} -> HTTP:400
```

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
|---|---|---|---|
| 1 | `listOrders` (dòng 235–243 `sample-agent.diff`, `MealOrderService.java`): khi `date != null` chỉ gọi `findByDeliveryDateOrderByIdAsc(date)` và đặt khối lọc `status` trong nhánh `else` | Khi truyền đồng thời cả `date` và `status`, bộ lọc `status` bị bỏ qua hoàn toàn. Ví dụ: `GET /api/orders?date=2026-12-18&status=PENDING` trả về cả 4 đơn `#5, #6, #7, #8` (gồm cả `#6 CONFIRMED` và `#8 CANCELLED`) thay vì chỉ `#5, #7`. | Đưa phần lọc `status` ra ngoài nhánh `else` để luôn áp dụng đồng thời cả hai bộ lọc `status` và `date` khi cùng có mặt. |
| 2 | `remainingBoxes` (dòng 264–265 `sample-agent.diff`, `MealOrderService.java`): gọi `menuItem.setDailyLimit(menuItem.getDailyLimit() - usedBoxes)` trên JPA entity đang được quản lý | Khi `changeQuantity` (`@Transactional`) commit, Hibernate dirty-checking ghi đè cột `daily_limit` trong bảng `menu_items` của MySQL thành số suất còn lại. Ví dụ: tăng suất đơn `#5` (món 1 `dailyLimit = 60`, đã giữ `55`), `menu_items.id = 1` bị sửa vĩnh viễn từ `60` xuống `5`, làm các ngày khác cũng bị giới hạn sai thành 5 suất/ngày. | Không gọi `setDailyLimit`; chỉ tính và trả về `Math.max(0, menuItem.getDailyLimit() - usedBoxes)`. |
| 3 | `changeQuantity` (dòng 316–318 `sample-agent.diff`, `MealOrderService.java`): kiểm tra `if (order.getDeliveryDate().isBefore(today))` | Chỉ chặn đơn có ngày giao trước hôm nay, bỏ sót đơn giao **đúng hôm nay** (`deliveryDate == TODAY`). Ví dụ: với `TODAY = 2026-12-16`, gọi `POST /api/orders/1/quantity` cho đơn `#1` (`deliveryDate = 2026-12-16`) vẫn tăng suất được thay vì trả `409`. | Đổi điều kiện thành `if (!order.getDeliveryDate().isAfter(today))` để chặn cả `deliveryDate == TODAY` (và với quy tắc sau giờ chốt bếp thì chặn `!order.getDeliveryDate().isAfter(today.plusDays(1))`). |

---

## 6. Git, phạm vi sửa và build (mục 4.5)

Dán kết quả `git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status` và `npm run build` (trong `frontend/`). Ghi 1–2 câu nhận xét: có tệp nào bị sửa ngoài phạm vi không.

```text
$ git log --oneline -6
6723f2b feat(4.3): add order delivery fees, VAT, and daily report
e1f01aa feat(4.2): add quantity increase with tiered fees and MySQL history
53a88fd feat(4.1): validate remaining boxes, filter by date, and confirm orders
07ee2fc docs: add conventions, spec, and implementation plan
21596d8 chore: add unmodified starter-kit for cateringbox-order
e8e43f2 first commit

$ git diff --stat 21596d8 HEAD
 cateringbox-order/backend/build.gradle                                             |   1 +
 cateringbox-order/backend/src/main/java/com/cateringbox/controller/MealOrderController.java |  39 +++-
 cateringbox-order/backend/src/main/java/com/cateringbox/dto/ChangeQuantityRequest.java |   8 +
 cateringbox-order/backend/src/main/java/com/cateringbox/dto/DeliverOrderRequest.java   |   8 +
 cateringbox-order/backend/src/main/java/com/cateringbox/model/QuantityChangeLog.java   |  51 +++++
 cateringbox-order/backend/src/main/java/com/cateringbox/repository/MealOrderRepository.java |   5 +
 cateringbox-order/backend/src/main/java/com/cateringbox/repository/QuantityChangeLogRepository.java |   9 +
 cateringbox-order/backend/src/main/java/com/cateringbox/service/MealOrderService.java  | 186 +++++++++++++++-
 cateringbox-order/backend/src/test/java/com/cateringbox/service/MealOrderService41Test.java | 169 ++++++++++++++
 cateringbox-order/backend/src/test/java/com/cateringbox/service/MealOrderService42Test.java | 174 +++++++++++++++
 cateringbox-order/backend/src/test/java/com/cateringbox/service/MealOrderService43Test.java | 153 +++++++++++++
 cateringbox-order/docs/conventions.md                                              |  29 +++
 cateringbox-order/docs/plan.md                                                     |  47 ++++
 cateringbox-order/docs/spec.md                                                     | 111 ++++++++++
 cateringbox-order/frontend/src/App.jsx                                             | 243 ++++++++++++++++++++-
 cateringbox-order/frontend/src/api/ordersApi.js                                    |  44 +++-
 16 files changed, 1270 insertions(+), 7 deletions(-)

$ git status (trong cateringbox-order/)
nothing to commit, working tree clean

$ npm run build (trong cateringbox-order/frontend/)
vite v5.4.21 building for production...
✓ 32 modules transformed.
dist/index.html                   0.42 kB │ gzip:  0.29 kB
dist/assets/index-D5ARogeF.css    0.97 kB │ gzip:  0.47 kB
dist/assets/index-CzjJks5v.js   151.68 kB │ gzip: 48.42 kB
✓ built in 1.52s
```

Nhận xét: Toàn bộ thay đổi chỉ nằm trong `cateringbox-order/backend/`, `cateringbox-order/frontend/`, `cateringbox-order/docs/`, `cateringbox-order/.gitignore` và `submission.md`; các tệp `database/init.sql`, `.env` và `sample-agent.diff` không bị sửa hoặc đưa lên Git.
