# Quy ước dự án CateringBox (`cateringbox-order`)

## 1. Cấu trúc và phạm vi mã nguồn
- Chỉ chỉnh sửa trong `cateringbox-order/backend/`, `cateringbox-order/frontend/`, `cateringbox-order/docs/` và `submission.md`.
- **Không sửa** `cateringbox-order/.env` (trừ cấu hình mật khẩu máy cục bộ nếu cần chạy), `cateringbox-order/database/init.sql`, `sample-agent.diff`, hoặc các thư mục dự án khác ngoài `cateringbox-order`.
- Mọi tên tệp, lớp, biến, hàm, bảng và cột mới trong CSDL đặt bằng tiếng Anh có nghĩa, tuân theo chuẩn camelCase (Java/JS), PascalCase (Class/Component), snake_case (bảng/cột MySQL).

## 2. Quy ước Backend (Java 17 + Spring Boot 3)
- Tách lớp rõ ràng: `controller` (nhận request, trả response) → `service` (nghiệp vụ, `@Transactional` cho thao tác ghi nhiều bảng) → `repository` (truy vấn JPA).
- Không viết cứng `id`, ngày (`TODAY`), hay số tiền; luôn đọc `TODAY` qua `MealOrderService.getToday()` (lấy từ `CATERINGBOX_TODAY`).
- Không thay đổi trạng thái của JPA entity đã quản lý (như `MenuItem.dailyLimit`) khi chỉ tính toán giá trị tạm.
- Toàn bộ số tiền dùng kiểu nguyên `int` / `long` (đơn vị VND), tính toán làm tròn bằng phép chia nguyên để tránh sai số dấu phẩy động.
- Định dạng lỗi thống nhất: trả về `{ "error": "<thông điệp>" }` qua `ApiException` + `GlobalExceptionHandler`:
  - `400 Bad Request`: dữ liệu đầu vào thiếu, sai định dạng, hoặc ngoài miền giá trị hợp lệ.
  - `404 Not Found`: không tìm thấy tài nguyên (`orderId`, `menuItemId`).
  - `409 Conflict`: vi phạm trạng thái đơn hoặc quy tắc nghiệp vụ (vượt số suất còn lại, quá số lần tăng, qua ngày/giờ chốt bếp).

## 3. Quy ước MySQL
- Bảng mới sử dụng `AUTO_INCREMENT` khóa chính `id`, khóa ngoại tham chiếu rõ ràng, kiểu `INT` cho số lượng/tiền và `DATE` cho ngày.
- Bảng mới phải tương thích `spring.jpa.hibernate.ddl-auto=update` để tự tạo lại sau khi chạy `database/init.sql`.

## 4. Quy ước Frontend (React + Vite)
- Toàn bộ lời gọi API đặt tập trung trong `frontend/src/api/ordersApi.js`, dùng `parseResponse` để ném lỗi từ `{ "error": "..." }`.
- Giao diện hiển thị tiếng Việt đồng nhất với phần có sẵn; số tiền định dạng theo `vi-VN` + `VND`.
- Không để lỗi đỏ trên Console trình duyệt; chạy `npm run build` thành công trước khi hoàn tất mỗi bước.

## 5. Quy ước Git và kiểm chứng
- Không commit `.env`, `backend/build/`, `backend/.gradle/`, `backend/bin/`, `frontend/node_modules/`, `frontend/dist/`.
- Thực hiện từng bước nhỏ theo `docs/plan.md`; mỗi bước hoàn thành phải có kiểm chứng chạy thật (API / build / test) trước khi commit.
