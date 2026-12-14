# Hướng dẫn Mock API & JSON Server — AnatomAR (TASK-03)

## 1. Cấu trúc dữ liệu `db.json` (8 thực thể chính + 1 thực thể bổ trợ)
| # | Endpoint | Số bản ghi mẫu | Mô tả |
|---|---|---|---|
| 1 | `/users` | 6 | Tài khoản Khách / Sinh viên / Giảng viên / Quản trị viên (`active`, `disabled`) |
| 2 | `/bodySystems` | 6 | Các hệ cơ quan (`active`, `archived`) |
| 3 | `/organs` | 6 | Cơ quan giải phẫu kèm tọa độ SVG `position {x, y}` |
| 4 | `/organModels` | 5 | Mô hình cơ quan, danh sách lớp cấu tạo và hotspot |
| 5 | `/quizQuestions` | 5 | Câu hỏi trắc nghiệm ghi nhớ kèm `explanation` |
| 6 | `/quizAttempts` | 5 | Lịch sử làm bài trắc nghiệm và điểm số theo hệ |
| 7 | `/flashcards` | 5 | Thẻ lật ghi nhớ mặt trái/mặt phải |
| 8 | `/memorizedMarkers` | 5 | Dấu `memorized` / `review` của từng sinh viên theo cơ quan |
| 9 | `/topicSuggestions` | 2 | Đề xuất học liệu mới từ vai trò Khách (`pending`, `approved`) |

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
- `PATCH http://localhost:3000/users/u-03` — Cập nhật / Vô hiệu hóa tài khoản
- Mở `pages/api-explorer.html` qua Live Server để kiểm tra trực quan cả 8 thực thể cùng 3 trạng thái **Đang tải / Rỗng / Lỗi**.
