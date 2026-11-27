# BÀI LÀM – ĐÁNH GIÁ NĂNG LỰC FRONTEND (K24)

- **Mã đề:** 01
- **Họ tên:**
- **Lớp:**
- **Link repository:**
- **Hệ điều hành (Windows/macOS):** Windows
- **Mã commit P2 đã nộp trước phút 90 (gõ `git log --oneline -1`):**
- **Phiên bản Node.js (gõ `node -v`):** v24.21.0

## 4.1. Giao diện danh sách sản phẩm

> Pha 1 – mức AI-0 (không dùng AI).

> Chấm trực tiếp trên mã nguồn thư mục officemart_admin. Đánh dấu `[x]` vào các mục đã làm để tự kiểm tra.

- [x] 4.1.1. Bố cục trang
- [x] 4.1.2. Bảng sản phẩm
- [x] 4.1.3. Định dạng dữ liệu
- [x] 4.1.4. Hiển thị trên điện thoại

## 4.2. Thêm, sửa, xoá sản phẩm qua API

> Pha 1 – mức AI-0 (không dùng AI).

> Chấm trực tiếp trên mã nguồn thư mục officemart_admin.

- [x] 4.2.1. Tải danh sách
- [x] 4.2.2. Form thêm sản phẩm
- [x] 4.2.3. Gửi form
- [x] 4.2.4. Sửa sản phẩm
- [x] 4.2.5. Xoá sản phẩm

## 4.3. Tìm kiếm, lọc và phân trang

> Pha 2 – mức AI-2 (được dùng AI, ghi nhật ký ở Mục 4.3.5).

> Mục 4.3.1 đến 4.3.3 và ý c của Mục 4.3.4 chấm trực tiếp trên mã nguồn.

- [x] 4.3.1. Tìm kiếm và lọc
- [x] 4.3.2. Phân trang
- [x] 4.3.3. Đồng bộ URL

### 4.3.4. Phản biện mã do AI sinh

#### a) Thao tác làm danh sách hiển thị sai

Các bước thao tác:

```text
1. Khởi chạy API chế độ chậm bằng lệnh `npm run api:cham` (request có `q` bắt đầu bằng "ban" bị trễ 2,5 giây; các request khác trễ 0,1 giây).
2. Gắn hook `src/ai/useProductSearch_ai.js` vào trang danh sách `/products`.
3. Gõ từ khoá "ban" vào ô tìm kiếm (`search-input`) và đợi khoảng 500 ms để request `GET /api/products?q=ban&page=1&limit=10` được gửi đi (đang chờ phản hồi 2,5 giây).
4. Trong lúc request "ban" chưa trả về, xoá nhanh ô tìm kiếm và gõ "chuot", đợi > 400 ms để request `GET /api/products?q=chuot&page=1&limit=10` được gửi đi.
```

Kết quả hiển thị:

```text
Sau khoảng 0,1 giây, danh sách hiển thị đúng các sản phẩm chuột ("Chuột không dây M220", ...). Tuy nhiên khoảng 1,5–2 giây sau đó, khi request "ban" trước đó trả kết quả về muộn hơn, danh sách trên màn hình tự động bị ghi đè thành các sản phẩm bàn/bàn phím ("Bàn phím...", "Bàn làm việc..."), trong khi ô tìm kiếm và URL vẫn đang là `q=chuot`.
```

Kết quả đúng:

```text
Danh sách phải giữ nguyên kết quả của từ khoá mới nhất ("chuot") và bỏ qua hoặc huỷ kết quả của request cũ ("ban").
```

#### b) Vì sao hook hiển thị sai

Hook `src/ai/useProductSearch_ai.js` không huỷ request cũ bằng `AbortController` và cũng không kiểm tra xem request hiện tại còn hợp lệ/mới nhất hay không trước khi gọi `setData` và `setTotal`. Do đó khi mạng chậm (race condition), request gửi trước nhưng trả về sau sẽ ghi đè lên state của request gửi sau nhưng trả về trước.

#### c) Hook đã sửa

> Chấm trực tiếp trên file src/hooks/useProductSearch.js và trang danh sách.

### 4.3.5. Nhật ký dùng AI (giữ – sửa – loại bỏ)

> Ghi ít nhất 2 lần dùng AI có ảnh hưởng đến mã nộp. Không dùng AI trong Pha 2 thì xoá bảng và ghi "Không sử dụng AI trong Pha 2".

| Lần | Câu lệnh chính gửi cho AI | Đoạn mã hoặc ý AI đưa ra (file) | Quyết định (giữ/sửa/loại bỏ) | Lý do | Bằng chứng kiểm chứng (chạy thử gì, kết quả) |
|---|---|---|---|---|---|
| 1 | Chuyển giao diện bảng sản phẩm sang Tailwind CSS và Ant Design | Gợi ý dùng `<Table>` của `antd` thay cho thẻ `<table>` thuần (`src/components/ProductTable.jsx`) | Sửa (loại bỏ `<Table>` của `antd`, giữ `Button`/`Tag`/`Space` của `antd` và viết lại `<table>`, `<thead>`, `<tbody>` + `ProductRow`) | Đề bài Mục 4.1.2 yêu cầu dùng thẻ `table`, `thead`, `tbody` và tách component `ProductRow` riêng; ngoài ra `<Table>` của `antd` gây lỗi `window.matchMedia` trong `jsdom` khi chạy test | Chạy `npm run tu-kiem-tra`: khi bỏ `ProductRow`/dùng `<Table>` của `antd` trong `jsdom` phát sinh lỗi `window.matchMedia`; sau khi dùng `table` + `ProductRow` thì `npm run tu-kiem-tra` đạt 3/3 pass |
| 2 | Viết hook `useProductSearch` hỗ trợ huỷ request cũ và đồng bộ tìm kiếm, lọc, phân trang với URL | Đề xuất tạo `AbortController` trong `useEffect`, truyền `signal` vào `api.get('/products')`, bỏ qua lỗi `CanceledError` và thêm cờ `active` (`src/hooks/useProductSearch.js`, `src/pages/ProductListPage.jsx`) | Giữ và sửa thêm phần chuẩn hoá URL (tránh reset `page` khi mount hoặc Back/Forward, trim từ khoá khoảng trắng, giới hạn `page` hợp lệ) | Nếu chỉ dùng debounce và `useEffect` đơn thuần thì khi mở thẳng `/products?q=chuot&page=2` hoặc bấm Back/Forward dễ bị reset về trang 1 | Chạy `npm run tu-kiem-tra` (3/3 pass) và `npx vite build` thành công (0 lỗi biên dịch) |

## Ghi chú (không tính điểm)

- **Từ khoá chỉ có khoảng trắng:** Trong `ProductListPage.jsx` và `useProductSearch.js`, giá trị `searchTerm` được `.trim()` trước khi so sánh với `urlQ`, đưa lên URL và gửi tham số `q` lên API. Nếu người dùng chỉ nhập khoảng trắng thì tham số `q` được bỏ qua, không phát sinh request thừa.
- **Số trang trên URL không hợp lệ (`page=-3`, `page=0`, `page=abc`):** Hàm `parsePage` kiểm tra `Number.isInteger(n) && n >= 1`, nếu không hợp lệ tự động quy về `1`.
- **Số trang vượt quá tổng số trang (`page=999`):** Sau khi tải xong danh sách và biết `totalPages`, nếu `total > 0` và `urlPage > totalPages`, trang tự động điều chỉnh về `totalPages` bằng `replace: true` để tránh hiển thị trang trống.
