# AnatomAR — Hệ thống hỗ trợ giảng dạy và học tập môn Giải phẫu

## Chạy thử với Live Server

1. Chạy `npm ci` sau khi tải dự án. Chạy `npm run api:demo` trước khi mở trang. Chỉ chạy một API ở cổng 3000.
2. Mở `index.html` bằng Live Server. Nếu đã dùng chế độ ngoại tuyến, đóng tab cũ và mở tab mới.
3. Dùng `student@example.test`, `teacher@example.test` hoặc `admin@example.test` với mật khẩu thử `AnatomAR123!`. Đăng xuất để đổi vai trò.

Chế độ demo chỉ chạy trên máy cá nhân. Thay đổi dữ liệu API sẽ mất khi dừng máy chủ. Tùy chọn giao diện và lịch sử cục bộ vẫn nằm trong trình duyệt. Dùng dữ liệu giả và không nhập thông tin cá nhân. Chạy `npm run api` để dùng dữ liệu của dự án. Mỗi nhánh cá nhân chỉ có các màn hình riêng đã triển khai trên nhánh đó.

> **Học phần:** Phát triển ứng dụng Web cơ bản (CSE122) · **Đề tài:** BTL-17  
> **Nhóm thực hiện:** 3 sinh viên · **Loại sản phẩm:** Web Frontend nhiều trang, nhiều vai trò + Mock API

## 1. Giới thiệu
**AnatomAR** giúp giảng viên xây dựng học liệu trực quan về cơ thể người (hệ cơ quan, cơ quan, mô hình, sơ đồ SVG, câu hỏi trắc nghiệm) và giúp sinh viên học Giải phẫu sinh động qua sơ đồ cơ thể người tương tác, mô hình cơ quan xoay/phóng to, thẻ flashcard ghi nhớ và bài trắc nghiệm kèm giải thích.

## 2. Cấu trúc thư mục
```text
.
├── README.md
├── db.json                  # Dữ liệu Mock API (8 thực thể chính và 2 thực thể bổ trợ)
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
Hệ thống `js/api.js` tự động nhận diện và tương thích với **cả lệnh JSON Server chuẩn của môn học lẫn máy chủ bảo vệ mật khẩu**:

```bash
# Cách 2A — Lệnh JSON Server chuẩn môn học:
npx json-server --watch db.json --port 3000

# Hoặc Cách 2B — Máy chủ JSON Server kèm middleware ẩn passwordHash:
npm install
npm run api
```
Sau đó mở `index.html` qua Live Server trong tab mới; `js/api.js` sẽ tự động kết nối `http://127.0.0.1:3000`.

Khi chưa kết nối máy chủ lần nào, tab có thể dùng bản cục bộ nếu không kết nối được. Tab cục bộ giữ nguyên chế độ đến khi đóng. Sau khi kết nối máy chủ, trình duyệt ghi nhớ chế độ máy chủ để tránh ghi nhầm khi mất mạng. Muốn demo riêng chế độ cục bộ, mở cửa sổ riêng tư mới khi API đang tắt. Dữ liệu hai chế độ không tự đồng bộ.

Chạy `npm test` để kiểm tra với dữ liệu tạm. Dự án là Mock API, các quyền trên giao diện không thay thế xác thực và phân quyền phía máy chủ. Live Server có thể phục vụ trực tiếp `db.json` chứa giá trị băm. Chỉ dùng dữ liệu thử nghiệm trên localhost.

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
