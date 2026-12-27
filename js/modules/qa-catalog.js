function screen(id, title, role, implemented, note) {
  const path = id === "index" ? "../index.html" : `../pages/${id}.html`;
  return { id, title, path, role, implemented, note };
}

const todo = "Khung TODO, đang chờ triển khai giao diện nghiệp vụ.";

export const QA_SCREENS = [
  screen("visitor-systems-overview", "Tổng quan hệ cơ quan", "guest", false, todo),
  screen("visitor-organ-preview", "Mô hình cơ quan mẫu", "guest", false, todo),
  screen("visitor-topic-suggestion", "Đề xuất chủ đề", "guest", false, todo),
  screen("student-dashboard", "Bảng điều khiển Sinh viên", "student", false, todo),
  screen("student-system-view", "Học theo hệ cơ quan", "student", false, todo),
  screen("student-flashcards", "Thẻ ghi nhớ", "student", false, todo),
  screen("student-organ-model", "Mô hình cơ quan 3D tương tác", "student", true, "Studio 3D và đánh dấu đã thuộc."),
  screen("student-memory-quiz", "Trắc nghiệm ghi nhớ", "student", true, "Làm bài và xem kết quả trắc nghiệm."),
  screen("teacher-dashboard", "Bảng điều khiển Giảng viên", "teacher", false, todo),
  screen("teacher-anatomy-manage", "Quản lý mô hình giải phẫu", "teacher", false, todo),
  screen("teacher-quiz-builder", "Soạn trắc nghiệm", "teacher", false, todo),
  screen("teacher-visual-builder", "Dựng học liệu SVG", "teacher", false, todo),
  screen("teacher-student-progress", "Tiến độ sinh viên", "teacher", false, todo),
  screen("admin-dashboard", "Bảng điều khiển Quản trị", "admin", true, "Tổng quan dữ liệu quản trị."),
  screen("admin-user-management", "Quản lý người dùng", "admin", true, "Danh sách và thao tác quản trị tài khoản."),
  screen("admin-body-system-config", "Cấu hình hệ cơ quan", "admin", true, "Quản lý và lưu trữ hệ cơ quan."),
  screen("index", "Trang chủ / Cổng vào", "shared", true, "Trang công khai để vào các không gian theo vai trò."),
  screen("login", "Đăng nhập", "shared", true, "Xác thực tài khoản."),
  screen("register", "Đăng ký", "shared", true, "Tạo tài khoản."),
  screen("forgot-password", "Quên mật khẩu", "shared", true, "Giao diện khôi phục mật khẩu."),
  screen("profile", "Hồ sơ cá nhân", "shared", true, "Trang dùng chung của thành viên đã đăng nhập."),
  screen("settings", "Cài đặt tài khoản", "shared", true, "Trang dùng chung của thành viên đã đăng nhập."),
  screen("notifications", "Thông báo", "shared", true, "Trang dùng chung của thành viên đã đăng nhập."),
  screen("403", "Không có quyền truy cập", "shared", true, "Trang lỗi hệ thống 403."),
  screen("404", "Không tìm thấy trang", "shared", true, "Trang lỗi hệ thống 404."),
  screen("heart-3d-studio", "Studio Tim 3D", "student", true, "Studio trực quan tương tác dành cho sinh viên và quản trị viên."),
  screen("api-explorer", "Kiểm thử Mock API", "shared", true, "Trang công cụ kiểm thử API công khai."),
  screen("layout-shell-demo", "Demo Layout Shell", "shared", true, "Trang mẫu bố cục và điều hướng bốn vai trò."),
  screen("qa-responsive", "Kiểm tra giao diện", "admin", true, "Trang công cụ kiểm định giao diện và dữ liệu."),
];

export const QA_COLLECTIONS = [
  "users",
  "bodySystems",
  "organs",
  "organModels",
  "quizQuestions",
  "flashcards",
  "quizAttempts",
  "memorizedMarkers",
  "topicSuggestions",
  "notifications",
];
