# AnatomAR — Hệ thống hỗ trợ giảng dạy và học tập môn Giải phẫu

> **Học phần:** Phát triển ứng dụng Web cơ bản (CSE122) · **Đề tài:** BTL-17  
> **Nhóm thực hiện:** 3 sinh viên · **Loại sản phẩm:** Web Frontend nhiều trang, nhiều vai trò + Mock API

## 1. Giới thiệu
**AnatomAR** giúp giảng viên xây dựng học liệu trực quan về cơ thể người (hệ cơ quan, cơ quan, mô hình, sơ đồ SVG, câu hỏi trắc nghiệm) và giúp sinh viên học Giải phẫu sinh động qua sơ đồ cơ thể người tương tác, mô hình cơ quan xoay/phóng to, thẻ flashcard ghi nhớ và bài trắc nghiệm kèm giải thích.

## 2. Cấu trúc thư mục
```text
.
├── README.md
├── db.json                  # Dữ liệu Mock API (8 thực thể Giải phẫu, không có tài khoản mẫu)
├── index.html               # Trang chủ / Cổng vào hệ thống
├── docs/
│   ├── project-proposal.md  # Đề cương dự án (ngữ cảnh, vấn đề, mục tiêu)
│   ├── screen-list.md       # Bảng kiểm kê màn hình & tiến độ hoàn thành
│   ├── team-assignment.md   # Phân công 3 sinh viên, Git & OBS
│   ├── git-workflow.md      # Nhánh làm việc của từng thành viên & quy trình PR
│   ├── api-guide.md         # Hướng dẫn Mock API / JSON Server (8 thực thể)
│   └── ai-usage-report.md   # Báo cáo khai báo sử dụng AI
├── design/
│   ├── figma-link.txt       # Liên kết Figma/Canva và checklist UI/UX
│   └── mockups/             # Ảnh xuất từ Figma/Canva
├── pages/                   # Toàn bộ màn hình theo vai trò & dùng chung
├── assets/
│   ├── images/
│   ├── icons/
│   ├── data/
│   └── organ-svg/
├── css/
│   ├── style.css            # Design tokens & giao diện dùng chung
│   └── responsive.css       # Quy tắc hiển thị Tablet / Mobile
└── js/
    ├── api.js               # Kết nối JSON Server / fallback LocalStorage
    ├── main.js              # Điều hướng, trạng thái UI & tiện ích chung
    └── modules/             # Logic JS riêng cho từng màn hình
```

## 3. Cách chạy dự án cục bộ
### Cách 1: Chạy nhanh bằng Live Server (không cần cài thêm gói)
1. Mở thư mục dự án trong VS Code.
2. Nhấn **Go Live** (Live Server) tại `index.html`.
3. `js/api.js` sẽ tự động nạp dữ liệu từ `db.json` và lưu thay đổi CRUD vào `localStorage`.

### Cách 2: Chạy cùng JSON Server (khuyên dùng khi kiểm thử API thật)
```bash
npx json-server --watch db.json --port 3000
```
Sau đó mở `index.html` qua Live Server; `js/api.js` sẽ tự động ưu tiên gọi `http://localhost:3000`.

## 4. Quy trình Git của nhóm
- Nhánh chính: `main` (ổn định), `dev` (tích hợp), `feature/<ten-man-hinh>` (phát triển).
- Chuẩn commit (Conventional Commits): `feat:`, `fix:`, `style:`, `refactor:`, `docs:`.
- **Không dùng** commit chung chung như `update`, `done`, `final`, `fix code`.
- Luồng làm việc: `Trello Task → Branch từ dev → Code → Commit → Push → PR → Review → Merge dev → Test → Merge main`.

## 5. Minh chứng Video OBS
Mỗi màn hình đã duyệt phải có **1 video OBS** đặt tên theo mẫu:
- `SV1-01-student-system-view.mp4`
- `SV2-01-admin-user-management.mp4`
- `SV3-01-teacher-anatomy-manage.mp4`

Xem chi tiết bảng kiểm kê màn hình tại [`docs/screen-list.md`](docs/screen-list.md).
