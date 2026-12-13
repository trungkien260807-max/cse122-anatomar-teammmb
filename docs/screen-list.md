# Bảng kiểm kê màn hình — AnatomAR (BTL-17)

> **Nguyên tắc:** ĐỘ ĐẦY ĐỦ CỦA NGHIỆP VỤ > SỐ LƯỢNG GIAO DIỆN.  
> **Minh chứng:** Mỗi màn hình đã duyệt = 1 Video OBS giảng giải + chứng minh làm lại được.

## 1. Danh sách 16 màn hình nền tảng bắt buộc

### A. Vai trò Khách (3 màn hình)
| # | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Trạng thái | Video OBS |
|---|---|---|---|---|---|---|---|
| 1 | `pages/visitor-systems-overview.html` | Hệ cơ quan tổng quan | R | SV1 | `feature/visitor-systems-overview` | Chưa làm | — |
| 2 | `pages/visitor-organ-preview.html` | Mô hình mẫu | R | SV1 | `feature/visitor-organ-preview` | Chưa làm | — |
| 3 | `pages/visitor-topic-suggestion.html` | Đề xuất chủ đề | C/R, Đang chờ | SV1 | `feature/visitor-topic-suggestion` | Chưa làm | — |

### B. Vai trò Sinh viên (5 màn hình)
| # | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Trạng thái | Video OBS |
|---|---|---|---|---|---|---|---|
| 4 | `pages/student-dashboard.html` | Bảng điều khiển | R, Hoàn thành | SV1 | `feature/student-dashboard` | Chưa làm | — |
| 5 | `pages/student-system-view.html` | Học theo hệ (SVG tương tác) | R, Đang tải/Rỗng | SV1 | `feature/student-system-view` | Chưa làm | — |
| 6 | `pages/student-organ-model.html` | Mô hình cơ quan | R/U, Đã thuộc | SV2 | `feature/student-organ-model` | Chưa làm | — |
| 7 | `pages/student-memory-quiz.html` | Trắc nghiệm ghi nhớ | C/R, Thành công/Lỗi | SV2 | `feature/student-memory-quiz` | Chưa làm | — |
| 8 | `pages/student-flashcards.html` | Thẻ ghi nhớ (Flashcards) | R/U, Đã thuộc | SV2 | `feature/student-flashcards` | Chưa làm | — |

### C. Vai trò Giảng viên (5 màn hình)
| # | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Trạng thái | Video OBS |
|---|---|---|---|---|---|---|---|
| 9 | `pages/teacher-dashboard.html` | Bảng điều khiển | R | SV3 | `feature/teacher-dashboard` | Chưa làm | — |
| 10 | `pages/teacher-anatomy-manage.html` | Quản lý mô hình | C/R/U/D(Lưu trữ) | SV3 | `feature/teacher-anatomy-manage` | Chưa làm | — |
| 11 | `pages/teacher-quiz-builder.html` | Soạn trắc nghiệm | C/R/U, Đang chờ | SV3 | `feature/teacher-quiz-builder` | Chưa làm | — |
| 12 | `pages/teacher-student-progress.html` | Tiến độ sinh viên | R | SV3 | `feature/teacher-student-progress` | Chưa làm | — |
| 13 | `pages/teacher-visual-builder.html` | Dựng học liệu SVG | C/R/U/D | SV3 | `feature/teacher-visual-builder` | Chưa làm | — |

### D. Vai trò Quản trị viên (3 màn hình)
| # | Tên tệp | Giao diện | CRUD / Trạng thái | Phụ trách | Nhánh Git | Trạng thái | Video OBS |
|---|---|---|---|---|---|---|---|
| 14 | `pages/admin-dashboard.html` | Bảng điều khiển | R | SV2 | `feature/admin-dashboard` | Chưa làm | — |
| 15 | `pages/admin-user-management.html` | Quản lý người dùng | C/R/U/D(Vô hiệu hóa) | SV2 | `feature/admin-user-management` | Chưa làm | — |
| 16 | `pages/admin-body-system-config.html` | Cấu hình hệ cơ quan | C/R/U, Lưu trữ | SV2 | `feature/admin-body-system-config` | Chưa làm | — |

---

## 2. Danh sách màn hình dùng chung
| # | Tên tệp | Giao diện | Phụ trách | Trạng thái |
|---|---|---|---|---|
| 17 | `index.html` | Trang chủ / Cổng vào | SV3 | Hoàn thành (chờ review) |
| 18 | `pages/login.html` | Đăng nhập | SV1 | Hoàn thành (chờ review) |
| 19 | `pages/register.html` | Đăng ký | SV1 | Hoàn thành (chờ review) |
| 20 | `pages/forgot-password.html` | Quên mật khẩu | SV1 | Hoàn thành (chờ review) |
| 21 | `pages/profile.html` | Hồ sơ cá nhân | SV2 | Chưa làm |
| 22 | `pages/settings.html` | Cài đặt | SV3 | Chưa làm |
| 23 | `pages/notifications.html` | Thông báo | SV3 | Chưa làm |
| 24 | `pages/403.html` | Không có quyền truy cập | SV1 | Chưa làm |
| 25 | `pages/404.html` | Không tìm thấy trang | SV1 | Chưa làm |

---

## 3. Định nghĩa hoàn thành (DoD) cho MỖI màn hình
- [ ] 1. Bản mô phỏng Figma/Canva
- [ ] 2. HTML ngữ nghĩa
- [ ] 3. CSS hoàn chỉnh + Responsive (Desktop / Tablet / Mobile)
- [ ] 4. Tương tác JavaScript có ý nghĩa
- [ ] 5. Kiểm tra hợp lệ biểu mẫu (Form Validation)
- [ ] 6. Kết nối dữ liệu Mock API / `db.json`
- [ ] 7. Trạng thái Tải / Rỗng / Lỗi khi hợp lý
- [ ] 8. Khả năng tiếp cận cơ bản (Accessibility: `alt`, `label`, `aria-*`, contrast)
- [ ] 9. PR đã được review và merge vào `dev`
- [ ] 10. Video OBS giảng giải + chứng minh làm lại được
- [ ] 11. Cập nhật `README.md` và bảng kiểm kê này
