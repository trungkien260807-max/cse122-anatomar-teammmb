# Phân công nhóm 3 sinh viên — AnatomAR (BTL-17)

## 1. Thông tin thành viên
| Mã | Họ và tên | Trello / GitHub | Vai trò chính | Trách nhiệm chéo |
|---|---|---|---|---|
| **SV1** | Phạm Bùi Gia Huy | `giahuyphmbui` | Khách (3 màn hình) + Sinh viên (`dashboard`, `system-view`, `flashcards`) + Auth (`index/login/register/forgot-password`) + Mockup Figma/Canva | Sơ đồ SVG, UI/UX, Responsive, Accessibility |
| **SV2** | Vũ Trung Kiên | `trungkienvu1` / `@trungkien260807-max` | Quản trị viên (3 màn hình) + Sinh viên (`organ-model`, `memory-quiz`) + `db.json` & JSON Server + QA responsive | JavaScript, Dữ liệu / Mock API (`db.json`, `api.js`), Review PR, QA |
| **SV3** | Nguyễn Hoàng Huy | `huynguyn83` | Giảng viên (5 màn hình) + Design tokens/Layout shell + Trang dùng chung (`profile/settings/notifications/403/404`) + Docs & Phát hành | Design System, Điều hướng, Tích hợp & Phát hành (`dev` → `main`) |

## 2. Lát cắt dọc bắt buộc cho mỗi thành viên
Mỗi sinh viên phải tự hoàn thành ít nhất 1 luồng end-to-end:
`Figma/Canva → HTML → CSS → JavaScript → Dữ liệu Mock API → Responsive → Nhánh Git → Commit → PR → Video OBS giảng giải`

## 3. Quy ước Git & Trello
- **Trello:** https://trello.com/b/W55hkiEr/cse122-anatomar-btl-17
- **Cột chuẩn:** `TỒN ĐỌNG → CẦN LÀM → ĐANG LÀM → CHỜ DUYỆT → HOÀN THÀNH`
- **Tên nhánh:** `feature/task-XX-<mo-ta-ngan>` (VD: `feature/task-03-db-json-8-entity-5-8-ban-ghi-giai`)
- **Commit chuẩn (Conventional Commits):**
  - `feat(api): configure json-server and verify 8 anatomy entities`
  - `fix(quiz): validate unanswered question before submit`
  - `style(responsive): adjust organ card grid for mobile`
  - `docs(team): update team assignment with real members`
- **Cấm:** `update`, `done`, `final`, `fix code`.

## 4. Quy ước Video OBS
- Tên tệp: `<MãSV>-<STT>-<tên-màn-hình>.mp4` (VD: `SV2-03-db-json-8-entity-5-8-ban-ghi-giai.mp4`).
- Đủ 7 nội dung: Mặt & giọng nói → Mở Figma giải thích → Mở HTML/CSS/JS → Giải thích layout/logic → Sửa trực tiếp 1 thay đổi nhỏ & chạy lại → Commit lên GitHub → Làm lại thao tác theo yêu cầu.
