# Phân công nhóm 3 sinh viên — AnatomAR

## 1. Thông tin thành viên
| Mã | Họ và tên | MSSV | GitHub Username | Vai trò chính | Trách nhiệm chéo |
|---|---|---|---|---|---|
| **SV1** | *(Điền tên)* | *(MSSV)* | `@...` | Khách (3) + Sinh viên (`dashboard`, `system-view`) + Auth dùng chung | Sơ đồ SVG, Responsive, Accessibility |
| **SV2** | *(Điền tên)* | *(MSSV)* | `@...` | Quản trị viên (3) + Sinh viên (`organ-model`, `memory-quiz`, `flashcards`) | JavaScript, Dữ liệu / Mock API (`db.json`, `api.js`), Review PR |
| **SV3** | *(Điền tên)* | *(MSSV)* | `@...` | Giảng viên (5) + Trang chủ & bố cục dùng chung | Design System, Điều hướng, Tích hợp & Phát hành (`dev` → `main`) |

## 2. Lát cắt dọc bắt buộc cho mỗi thành viên
Mỗi sinh viên phải tự hoàn thành ít nhất 1 luồng end-to-end:
`Figma/Canva → HTML → CSS → JavaScript → Dữ liệu Mock API → Responsive → Nhánh Git → Commit → PR → Video OBS giảng giải`

## 3. Quy ước Git & Trello
- **Trello:** `TỒN ĐỌNG → CẦN LÀM → ĐANG LÀM → CHỜ DUYỆT → HOÀN THÀNH`
- **Tên nhánh:** `feature/<ten-man-hinh>` (VD: `feature/student-system-view`)
- **Commit chuẩn:**
  - `feat(student-system-view): add interactive SVG organ highlight`
  - `fix(quiz): validate unanswered question before submit`
  - `style(responsive): adjust organ card grid for mobile`
  - `docs(screen-list): update completion status for SV1`
- **Cấm:** `update`, `done`, `final`, `fix code`.

## 4. Quy ước Video OBS
- Tên tệp: `<MãSV>-<STT>-<tên-màn-hình>.mp4` (VD: `SV1-01-student-system-view.mp4`).
- Đủ 7 nội dung: Mặt & giọng nói → Mở Figma giải thích → Mở HTML/CSS/JS → Giải thích layout/logic → Sửa trực tiếp 1 thay đổi nhỏ & chạy lại → Commit lên GitHub → Làm lại thao tác theo yêu cầu.
