# Đặc tả Thiết kế UI/UX — AnatomAR (TASK-02 · BTL-17)

Tài liệu thiết kế đầy đủ trước khi hiện thực chi tiết các màn hình, bao phủ 100% yêu cầu Mục 19 (Figma/Canva) của đề tài **AnatomAR — Hệ thống hỗ trợ giảng dạy và học tập môn Giải phẫu**.

---

## 1. Sơ đồ trang (Sitemap)
```mermaid
flowchart TD
    Root["index.html (Cổng vào AnatomAR)"]
    Auth["Xác thực & Dùng chung"]
    Visitor["Vai trò Khách (3 màn hình)"]
    Student["Vai trò Sinh viên (5 màn hình)"]
    Teacher["Vai trò Giảng viên (5 màn hình)"]
    Admin["Vai trò Quản trị viên (3 màn hình)"]

    Root --> Auth
    Root --> Visitor
    Root --> Student
    Root --> Teacher
    Root --> Admin

    Auth --> A1["login.html / register.html / forgot-password.html"]
    Auth --> A2["profile.html / settings.html / notifications.html"]
    Auth --> A3["403.html / 404.html"]

    Visitor --> V1["visitor-systems-overview.html"]
    Visitor --> V2["visitor-organ-preview.html"]
    Visitor --> V3["visitor-topic-suggestion.html"]

    Student --> S1["student-dashboard.html"]
    Student --> S2["student-system-view.html (SVG tương tác)"]
    Student --> S3["student-organ-model.html (Xoay/Phóng to)"]
    Student --> S4["student-flashcards.html (Thẻ lật)"]
    Student --> S5["student-memory-quiz.html (Trắc nghiệm)"]

    Teacher --> T1["teacher-dashboard.html"]
    Teacher --> T2["teacher-anatomy-manage.html"]
    Teacher --> T3["teacher-quiz-builder.html"]
    Teacher --> T4["teacher-visual-builder.html"]
    Teacher --> T5["teacher-student-progress.html"]

    Admin --> AD1["admin-dashboard.html"]
    Admin --> AD2["admin-user-management.html"]
    Admin --> AD3["admin-body-system-config.html"]
```

---

## 2. Luồng người dùng (User Flows)

### 2.1. Luồng Sinh viên (Học trực quan → Ghi nhớ → Tự kiểm tra)
```mermaid
flowchart LR
    Login["Đăng nhập (Sinh viên)"] --> Dash["student-dashboard.html\nXem % ghi nhớ theo hệ"]
    Dash --> Sys["student-system-view.html\nChọn hệ → Tô sáng SVG → Xem tooltip"]
    Sys --> Model["student-organ-model.html\nXoay/Phóng to → Đánh dấu Đã thuộc"]
    Model --> FC["student-flashcards.html\nLật thẻ → Đã thuộc / Cần ôn lại"]
    FC --> Quiz["student-memory-quiz.html\nLàm bài → Chấm điểm + Giải thích"]
    Quiz --> Dash
```

### 2.2. Luồng Giảng viên (Dựng học liệu → Soạn đề → Đánh giá)
```mermaid
flowchart LR
    TLogin["Đăng nhập (Giảng viên)"] --> TDash["teacher-dashboard.html"]
    TDash --> Manage["teacher-anatomy-manage.html\nThêm/Sửa/Lưu trữ cơ quan"]
    Manage --> Visual["teacher-visual-builder.html\nGán tọa độ SVG & lớp mô hình"]
    Visual --> QuizB["teacher-quiz-builder.html\nSoạn câu hỏi + giải thích"]
    QuizB --> Prog["teacher-student-progress.html\nTheo dõi % ghi nhớ từng SV"]
```

### 2.3. Luồng Khách & Quản trị viên
- **Khách:** `index.html` → `visitor-systems-overview.html` (xem 6 hệ cơ quan) → `visitor-organ-preview.html` (thử mô hình Tim / Lồng ngực) → `visitor-topic-suggestion.html` (gửi đề xuất chủ đề → trạng thái `Đang chờ`).
- **Quản trị viên:** `admin-dashboard.html` → `admin-user-management.html` (tạo/sửa/phân quyền/vô hiệu hóa tài khoản) ↔ `admin-body-system-config.html` (cấu hình hệ cơ quan, mã màu, lưu trữ).

---

## 3. Hướng dẫn thành phần tối thiểu (Design System)

### 3.1. Bảng màu (Color Tokens)
| Nhóm | Token | Mã màu | Mục đích sử dụng |
|---|---|---|---|
| Thương hiệu | `--color-primary` | `#0f766e` | Nút chính, link, mục điều hướng active (xanh y tế) |
| Phụ trợ | `--color-secondary` | `#0284c7` | Thông tin, huy hiệu hệ hô hấp, biểu đồ |
| Nền trang | `--color-bg` | `#f8fafc` | Nền tổng thể dịu mắt cho đọc học liệu dài |
| Thẻ/Khối | `--color-surface` | `#ffffff` | Card, bảng, hộp biểu mẫu |
| Viền | `--color-border` | `#e2e8f0` | Phân tách bố cục, viền input |
| Hệ tuần hoàn | `--sys-circulatory` | `#dc2626` | Tô sáng Tim & mạch máu trên SVG |
| Hệ hô hấp | `--sys-respiratory` | `#0284c7` | Tô sáng Phổi & đường thở trên SVG |
| Hệ thần kinh | `--sys-nervous` | `#7c3aed` | Tô sáng Não bộ & tủy sống trên SVG |
| Hệ tiêu hóa | `--sys-digestive` | `#d97706` | Tô sáng Gan & Dạ dày trên SVG |
| Hệ xương | `--sys-skeletal` | `#475569` | Tô sáng Lồng ngực & xương trên SVG |

### 3.2. Typography & Spacing
- **Font chữ:** `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- **Thang chữ:** `H1: 28px (Mobile 22px)` · `H2: 20px` · `H3: 17px` · `Body: 16px (line-height 1.6)` · `Caption/Badge: 12.5px`
- **Bo góc:** `6px` (button/input), `10px` (card), `999px` (badge/pill)
- **Khoảng cách chuẩn:** `8px / 12px / 16px / 24px / 32px`

### 3.3. Quy tắc Responsive (tới 360px)
| Breakpoint | Khung màn hình | Bố cục chuẩn |
|---|---|---|
| Desktop | `>= 992px` | Lưới 3–4 cột card; trang SVG chia 2 cột (trái: chọn hệ + sơ đồ SVG 60%, phải: bảng chi tiết + tooltip 40%) |
| Tablet | `640px – 991px` | Lưới 2 cột; bảng cuộn ngang `.table-responsive` |
| Mobile | `360px – 639px` | Lưới 1 cột; thanh điều hướng gom gọn; nút chạm tối thiểu `44×44px`; sơ đồ SVG co giãn theo `viewBox` không tràn ngang |

---

## 4. Ma trận 9 trạng thái UI bắt buộc
| Trạng thái | Kiểu hiển thị | Nơi áp dụng chính |
|---|---|---|
| **Đang tải (Loading)** | Skeleton / Spinner + `role="status"` | Khi gọi `api.list(...)` hoặc nộp bài trắc nghiệm |
| **Rỗng (Empty)** | Khung viền đứt nét + biểu tượng + nút hành động | Khi lọc hệ chưa có cơ quan / chưa có đề xuất |
| **Thành công (Success)** | Badge xanh `#dcfce7` / Toast thông báo | Lưu cơ quan, đánh dấu "Đã thuộc", nộp trắc nghiệm |
| **Lỗi (Error)** | Khung đỏ `#fef2f2` + nút "Thử lại" | Mất kết nối Mock API, lỗi validate biểu mẫu |
| **Vô hiệu hóa (Disabled)** | Badge xám `#f1f5f9` + nút khóa | Tài khoản bị vô hiệu hóa (`admin-user-management`) |
| **Đang chờ (Pending)** | Badge vàng `#fef3c7` | Đề xuất chủ đề (`visitor-topic-suggestion`), câu hỏi chờ duyệt |
| **Bị từ chối (Rejected)** | Badge đỏ `#fee2e2` + lý do | Đề xuất học liệu bị từ chối |
| **Hoàn thành (Completed)** | Badge xanh lá + thanh tiến độ `100%` | `student-dashboard`, `student-memory-quiz` |
| **Đã hủy / Lưu trữ (Archived)** | Badge xám + nút khôi phục | Xóa mềm cơ quan (`teacher-anatomy-manage`), hệ cơ quan (`admin-body-system-config`) |

---

## 5. Xem trực quan Wireframe & Mockup tương tác
Mở tệp [`design/mockups/wireframe-showcase.html`](mockups/wireframe-showcase.html) trên trình duyệt (Live Server) để xem đầy đủ:
1. Bảng thành phần Design System & 9 trạng thái UI.
2. Wireframe & Mockup Desktop / Mobile (360px) cho 4 vai trò.
3. **Mockup tương tác sơ đồ cơ thể người SVG** (chọn hệ, tô sáng vùng, bấm cơ quan hiện tooltip) & **Mockup Mô hình / Flashcard / Trắc nghiệm**.
