# Bảng kiểm kê màn hình — AnatomAR (BTL-17)

> **Nguyên tắc:** ĐỘ ĐẦY ĐỦ CỦA NGHIỆP VỤ > SỐ LƯỢNG GIAO DIỆN.  
> **Minh chứng:** Mỗi màn hình đã duyệt = 1 Video OBS giảng giải + chứng minh làm lại được.  
> **Đồng bộ Trello:** https://trello.com/b/W55hkiEr/cse122-anatomar-btl-17
> **Trạng thái** lấy theo cột Trello: `Khung khởi tạo` = CẦN LÀM/ĐANG LÀM, `Chờ duyệt` = đã xong trên nhánh `feature/*` và chờ review PR, `Hoàn thành` = đã merge vào `dev`/`main`.

## 1. Danh sách 16 màn hình nền tảng bắt buộc

### A. Vai trò Khách (3 màn hình)
| # | Mã Trello | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Hạn | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| 1 | TASK-06 | `pages/visitor-systems-overview.html` | Hệ cơ quan tổng quan | R | SV1 (Gia Huy) | `feature/task-06-visitor-systems-overview-html` | 15/12 | Hoàn thành (chờ review) |
| 2 | TASK-07 | `pages/visitor-organ-preview.html` | Mô hình mẫu (tim, xương) — ảnh thực tế, xoay 360° | R | SV1 (Gia Huy) | `feature/visitor-organ-preview` | 15/12 | Đã code — chờ video OBS + PR |
| 3 | TASK-08 | `pages/visitor-topic-suggestion.html` | Đề xuất chủ đề | C/R, Đang chờ | SV1 (Gia Huy) | `feature/visitor-topic-suggestion` | 15/12 | Khung khởi tạo |

### B. Vai trò Sinh viên (5 màn hình — Trọng tâm sáng tạo trực quan)
| # | Mã Trello | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Hạn | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| 4 | TASK-09 | `pages/student-dashboard.html` | Bảng điều khiển | R, Hoàn thành | SV1 (Gia Huy) | `feature/student-dashboard` | 16/12 | Khung khởi tạo |
| 5 | TASK-10 | `pages/student-system-view.html` | Học theo hệ (SVG tương tác) | R, Đang tải/Rỗng | SV1 (Gia Huy) | `feature/student-system-view` | 17/12 | Khung khởi tạo |
| 6 | TASK-11 | `pages/student-flashcards.html` | Thẻ ghi nhớ (Flashcards) | R/U, Đã thuộc | SV1 (Gia Huy) | `feature/student-flashcards` | 17/12 | Khung khởi tạo |
| 7 | TASK-12 | `pages/student-organ-model.html` | Mô hình cơ quan (xoay/phóng to) | R/U, Đã thuộc | SV2 (Kiên) | `feature/student-organ-model` | 18/12 | Chờ duyệt |
| 8 | TASK-13 | `pages/student-memory-quiz.html` | Trắc nghiệm ghi nhớ | C/R, Thành công/Lỗi | SV2 (Kiên) | `feature/kien-sv2` | 18/12 | Chờ duyệt |

### C. Vai trò Giảng viên (5 màn hình)
| # | Mã Trello | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Hạn | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| 9 | TASK-18 | `pages/teacher-dashboard.html` | Bảng điều khiển | R | SV3 (Hoàng Huy) | `feature/teacher-dashboard` | 20/12 | Khung khởi tạo |
| 10 | TASK-19 | `pages/teacher-anatomy-manage.html` | Quản lý mô hình | C/R/U/D(Lưu trữ) | SV3 (Hoàng Huy) | `feature/teacher-anatomy-manage` | 21/12 | Khung khởi tạo |
| 11 | TASK-20 | `pages/teacher-quiz-builder.html` | Soạn trắc nghiệm | C/R/U, Đang chờ | SV3 (Hoàng Huy) | `feature/teacher-quiz-builder` | 21/12 | Khung khởi tạo |
| 12 | TASK-21 | `pages/teacher-visual-builder.html` | Dựng học liệu SVG | C/R/U/D | SV3 (Hoàng Huy) | `feature/teacher-visual-builder` | 22/12 | Khung khởi tạo |
| 13 | TASK-22 | `pages/teacher-student-progress.html` | Tiến độ sinh viên | R | SV3 (Hoàng Huy) | `feature/teacher-student-progress` | 22/12 | Khung khởi tạo |

### D. Vai trò Quản trị viên (3 màn hình)
| # | Mã Trello | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Hạn | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| 14 | TASK-15 | `pages/admin-dashboard.html` | Bảng điều khiển | R | SV2 (Kiên) | `feature/kien-sv2` | 19/12 | Chờ duyệt |
| 15 | TASK-16 | `pages/admin-user-management.html` | Quản lý người dùng | C/R/U/D(Vô hiệu hóa) | SV2 (Kiên) | `feature/kien-sv2` | 19/12 | Chờ duyệt |
| 16 | TASK-17 | `pages/admin-body-system-config.html` | Cấu hình hệ cơ quan | C/R/U, Lưu trữ | SV2 (Kiên) | `feature/kien-sv2` | 20/12 | Chờ duyệt |

---

## 2. Danh sách màn hình dùng chung (9 màn hình)
| # | Mã Trello | Tên tệp | Giao diện | Phụ trách | Hạn | Trạng thái |
|---|---|---|---|---|---|---|
| 17 | TASK-05 | `index.html` | Trang chủ / Cổng vào | SV1 (Gia Huy) | 14/12 | Hoàn thành |
| 18 | TASK-05 | `pages/login.html` | Đăng nhập | SV1 (Gia Huy) | 14/12 | Hoàn thành |
| 19 | TASK-05 | `pages/register.html` | Đăng ký | SV1 (Gia Huy) | 14/12 | Hoàn thành |
| 20 | TASK-05 | `pages/forgot-password.html` | Quên mật khẩu | SV1 (Gia Huy) | 14/12 | Hoàn thành |
| 21 | TASK-14 | `pages/profile.html` | Hồ sơ cá nhân | SV3 (Hoàng Huy) | 18/12 | Khung khởi tạo |
| 22 | TASK-14 | `pages/settings.html` | Cài đặt | SV3 (Hoàng Huy) | 18/12 | Khung khởi tạo |
| 23 | TASK-14 | `pages/notifications.html` | Thông báo | SV3 (Hoàng Huy) | 18/12 | Khung khởi tạo |
| 24 | TASK-14 | `pages/403.html` | Không có quyền truy cập | SV3 (Hoàng Huy) | 18/12 | Khung khởi tạo |
| 25 | TASK-14 | `pages/404.html` | Không tìm thấy trang | SV3 (Hoàng Huy) | 18/12 | Khung khởi tạo |

---

## 3. Định nghĩa hoàn thành (DoD) cho MỖI màn hình
- [ ] 1. Bản mô phỏng Figma/Canva (`design/design-spec.md` & `design/mockups/wireframe-showcase.html`)
- [ ] 2. HTML ngữ nghĩa
- [ ] 3. CSS hoàn chỉnh + Responsive tới `360px`
- [ ] 4. Tương tác JavaScript có ý nghĩa
- [ ] 5. Kiểm tra hợp lệ biểu mẫu (Form Validation)
- [ ] 6. Kết nối dữ liệu Mock API / `db.json`
- [ ] 7. Trạng thái Tải / Rỗng / Lỗi khi hợp lý
- [ ] 8. Khả năng tiếp cận cơ bản (Accessibility: `alt`, `label`, `aria-*`, contrast)
- [ ] 9. PR đã được review và merge vào `dev`
- [ ] 10. Video OBS giảng giải + chứng minh làm lại được
- [ ] 11. Cập nhật `README.md` và bảng kiểm kê này
