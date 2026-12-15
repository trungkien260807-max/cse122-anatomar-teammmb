# Hướng dẫn Mock API & JSON Server — AnatomAR (TASK-03)

## 1. Cấu trúc dữ liệu `db.json` (8 thực thể chính + 1 thực thể bổ trợ)
| # | Endpoint | Bản ghi hiện có | Mô tả |
|---|---|---|---|
| 1 | `/users` | 2 | Tài khoản thật do đăng ký / đăng nhập Firebase ghi vào (`active`, `disabled`) — **không còn tài khoản mẫu** |
| 2 | `/bodySystems` | 6 | Các hệ cơ quan (`active`, `archived`) |
| 3 | `/organs` | 6 | Cơ quan giải phẫu kèm tọa độ SVG `position {x, y}` |
| 4 | `/organModels` | 5 | Mô hình cơ quan, danh sách lớp cấu tạo và hotspot |
| 5 | `/quizQuestions` | 300 | Ngân hàng câu hỏi trắc nghiệm ghi nhớ kèm `explanation` |
| 6 | `/quizAttempts` | 0 | Lịch sử làm bài — chỉ có lượt thi do sinh viên làm thật |
| 7 | `/flashcards` | 5 | Thẻ lật ghi nhớ mặt trái/mặt phải |
| 8 | `/memorizedMarkers` | 0 | Dấu `memorized` / `review` của từng sinh viên theo cơ quan |
| 9 | `/topicSuggestions` | 0 | Đề xuất học liệu mới từ vai trò Khách (`pending`, `approved`) |

> Số bản ghi các thực thể `users`, `quizAttempts`, `memorizedMarkers`, `topicSuggestions` thay đổi theo thao tác thật của người dùng; bảng trên là trạng thái `db.json` tại thời điểm cập nhật 15/12/2026.

## 2. Cách chạy JSON Server cục bộ
Yêu cầu: Đã cài **Node.js (LTS)** trên máy (tải tại https://nodejs.org).

```bash
# Cài đặt json-server (chạy 1 lần duy nhất)
npm install

# Khởi chạy Mock API tại http://localhost:3000
npm run api

# (Tùy chọn) Khởi chạy có độ trễ 600ms để kiểm thử trạng thái "Đang tải"
npm run api:delay
```

## 3. Kiểm thử nhanh endpoint
- `GET http://localhost:3000/bodySystems` — Lấy danh sách hệ cơ quan
- `GET http://localhost:3000/organs?systemId=sys-circulatory` — Lọc cơ quan theo hệ
- `POST http://localhost:3000/organs` — Thêm cơ quan mới
- `PATCH http://localhost:3000/users/u-06` — Cập nhật / Vô hiệu hóa tài khoản Quản trị viên
- Mở `pages/api-explorer.html` qua Live Server để kiểm tra trực quan cả 8 thực thể cùng 3 trạng thái **Đang tải / Rỗng / Lỗi**.
