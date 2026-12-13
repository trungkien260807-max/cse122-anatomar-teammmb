# Đề cương dự án — AnatomAR (BTL-17 · CSE122)

## 1. Thông tin chung
- **Tên sản phẩm:** AnatomAR – Hệ thống hỗ trợ giảng dạy và học tập môn Giải phẫu
- **Lĩnh vực:** Giáo dục đại học / Đào tạo Y khoa – Giải phẫu cơ thể người (Y học cơ sở)
- **Nhóm thực hiện:** 3 sinh viên
- **Phạm vi kỹ thuật:** Web Frontend nhiều trang, nhiều vai trò, CRUD, Responsive, tương tác JavaScript, Mock API (`db.json` / JSON Server / LocalStorage)

## 2. Ngữ cảnh & Phát biểu vấn đề
- **P1.** Sinh viên khó hình dung vị trí không gian và cấu tạo cơ quan khi chỉ xem tranh tĩnh trong giáo trình.
- **P2.** Khối lượng kiến thức Giải phẫu lớn, thiếu công cụ ghi nhớ và tự kiểm tra theo từng hệ cơ quan.
- **P3.** Giảng viên khó xây dựng sơ đồ/mô hình cơ quan trực quan và khó theo dõi mức ghi nhớ của từng sinh viên.
- **P4.** Sinh viên thiếu kênh hỏi đáp, giải thích chuyên sâu theo từng cấu trúc giải phẫu cụ thể.

## 3. Mục tiêu
- **O1.** Xây dựng hành trình người dùng trọn vẹn cho dạy–học môn Giải phẫu.
- **O2.** Thiết kế đủ giao diện cho 4 vai trò: Khách, Sinh viên, Giảng viên, Quản trị viên.
- **O3.** Đáp ứng đầy đủ CRUD và các trạng thái nghiệp vụ (Đang tải, Rỗng, Thành công, Lỗi, Đang chờ, Hoàn thành, Vô hiệu hóa, Lưu trữ).
- **O4.** Ứng dụng JS/DOM cho sơ đồ SVG tương tác, xoay/phóng to mô hình, flashcard, tìm kiếm, lọc theo hệ, kiểm tra hợp lệ biểu mẫu.
- **O5.** Tổ chức dữ liệu chuẩn qua Mock API (`db.json` với 8 thực thể).
- **O6.** Triển khai tối thiểu 3/4 cách truyền đạt kiến thức trực quan.
- **O7.** Quản lý bài bản bằng Trello, Git/GitHub (nhánh + PR) và Video OBS giảng giải.

## 4. Điểm nhấn truyền đạt kiến thức trực quan (Bắt buộc tối thiểu 3 cách)
1. **Sơ đồ cơ thể người tương tác SVG (`student-system-view.html`):** Chọn hệ cơ quan để tô sáng các cơ quan liên quan; bấm vào cơ quan xem tooltip tên, vị trí, chức năng.
2. **Mô hình cơ quan xoay & phóng to (`student-organ-model.html`):** Quan sát chi tiết cấu tạo cơ quan, đánh dấu "đã thuộc".
3. **Thẻ Flashcard ghi nhớ (`student-flashcards.html`):** Lật mặt trái (tên/ảnh) – mặt phải (vị trí/chức năng), đánh dấu "đã thuộc / cần ôn lại".
4. **Trắc nghiệm ghi nhớ kèm giải thích (`student-memory-quiz.html`):** Tự kiểm tra theo hệ cơ quan, hiện giải thích ngay khi chọn sai.

## 5. Hành trình người dùng tổng quát
`Khám phá / Đăng nhập → Thực hiện nghiệp vụ theo vai trò → Xem trạng thái / phản hồi → (Tùy chọn AI hỗ trợ) → Lưu / Duyệt / Xử lý → Bảng điều khiển / Hoàn tất`
