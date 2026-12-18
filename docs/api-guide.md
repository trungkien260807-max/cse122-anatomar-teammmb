# Hướng dẫn Mock API & JSON Server — AnatomAR (TASK-03)

## 1. Cấu trúc dữ liệu `db.json` (8 thực thể chính + 2 thực thể bổ trợ)
| # | Endpoint | Bản ghi hiện có | Mô tả |
|---|---|---|---|
| 1 | `/users` | 0 | Tài khoản thật do đăng ký / đăng nhập Firebase ghi vào (`active`, `disabled`) — **không còn tài khoản mẫu** |
| 2 | `/bodySystems` | 6 | Các hệ cơ quan (`active`, `archived`) |
| 3 | `/organs` | 6 | Cơ quan giải phẫu kèm tọa độ SVG `position {x, y}` |
| 4 | `/organModels` | 5 | Mô hình cơ quan, danh sách lớp cấu tạo và hotspot |
| 5 | `/quizQuestions` | 300 | Ngân hàng câu hỏi trắc nghiệm ghi nhớ kèm `explanation` |
| 6 | `/quizAttempts` | 0 | Lịch sử làm bài — chỉ có lượt thi do sinh viên làm thật |
| 7 | `/flashcards` | 5 | Thẻ lật ghi nhớ mặt trái/mặt phải |
| 8 | `/memorizedMarkers` | 0 | Dấu `memorized` / `review` của từng sinh viên theo cơ quan |
| 9 | `/topicSuggestions` | 0 | Đề xuất học liệu mới từ vai trò Khách (`pending`, `approved`) |
| 10 | /notifications | 0 | Thông báo theo tài khoản |

> Bảng mô tả dữ liệu khởi tạo. Số bản ghi thay đổi khi sử dụng ứng dụng.

## 2. Cách chạy JSON Server cục bộ
Yêu cầu: Đã cài **Node.js (LTS)** trên máy (tải tại https://nodejs.org).

```bash
# Cài đặt json-server (chạy 1 lần duy nhất)
npm install

# Khởi chạy Mock API tại http://127.0.0.1:3000
npm run api

# (Tùy chọn) Khởi chạy có độ trễ 600ms để kiểm thử trạng thái "Đang tải"
npm run api:delay
```

## 3. Kiểm thử nhanh endpoint
- `GET http://127.0.0.1:3000/bodySystems` — Lấy danh sách hệ cơ quan
- `GET http://127.0.0.1:3000/organs?systemId=sys-circulatory` — Lọc cơ quan theo hệ
- `POST http://127.0.0.1:3000/organs` — Thêm cơ quan mới
- `PATCH http://127.0.0.1:3000/users/u-06` — Cập nhật / Vô hiệu hóa tài khoản Quản trị viên
- Mở `pages/api-explorer.html` qua Live Server để kiểm tra trực quan cả 8 thực thể cùng 3 trạng thái **Đang tải / Rỗng / Lỗi**.

## 4. Cài đặt tài khoản (TASK-31)

- Sau khi đổi mật khẩu hoặc chọn **Đăng xuất các phiên khác**, các phiên cũ trên cùng nguồn dữ liệu bị từ chối khi mở trang được bảo vệ, khi trở lại cửa sổ hoặc trong lần kiểm tra định kỳ 15 giây khi trang đang hiển thị. Các tab dùng chung phiên hiện tại vẫn hoạt động. **Xóa lịch sử phiên trước** chỉ xóa lịch sử cục bộ.
- Đây là kiểm tra phiên phía giao diện cho Mock API. Chế độ localStorage chỉ đồng bộ trong cùng trình duyệt và cùng địa chỉ trang. Dùng tài khoản giả khi thử nghiệm.
- Trong **Cài đặt**, bật hoặc tắt thông báo rồi mở **Thông báo** để kiểm tra. Thử hoàn thành bộ thẻ hoặc thêm một hệ cơ quan đang mở từ tài khoản quản trị. Tắt cảnh báo thi không tắt giám sát thi.
- Nhắc ôn qua email dành cho sinh viên có email đã xác minh và tự bật tùy chọn. Máy chủ kiểm tra khi khởi động và mỗi giờ. Sau 72 giờ kể từ lúc bật hoặc lần lưu tiến độ hay bài trắc nghiệm gần nhất, mỗi đợt nghỉ học chỉ nhận một thư.
- Để thử gửi thư, cấu hình biến môi trường máy chủ `REMINDER_SERVICE_ID`, `REMINDER_TEMPLATE_ID`, `REMINDER_PUBLIC_KEY` và `REMINDER_PRIVATE_KEY` nếu dịch vụ yêu cầu. Dùng mẫu EmailJS riêng có `{{to_email}}` và `{{to_name}}`, cho phép gửi từ Node.js. Giữ khóa riêng ngoài Git. Chạy `npm run api` và duy trì máy chủ. Chế độ demo, JSON Server thuần và localStorage không gửi email định kỳ.
- Kiểm tra tự động bằng `npm test`. Các bài kiểm thử dùng dịch vụ gửi thư giả lập.
