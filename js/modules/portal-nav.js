/**
 * AnatomAR — NGUỒN SỰ THẬT DUY NHẤT cho điều hướng vai trò (portal + sidebar trang con)
 * Gộp ROLE_SCREENS (index-portal.js) và ROLE_CONFIG/SHARED_MENU (layout-shell.js):
 * mỗi vai trò khai báo đúng 1 lần { label, icon, crud, href(file) } kèm nhãn vi/en.
 * Mọi màn hình đọc từ đây — sửa 1 chỗ là toàn hệ thống theo.
 */

/* Khóa localStorage dùng chung (không đổi tên khóa đã phát hành ở trang khác) */
export const SESSION_KEY = "anatomar_auth_user";
export const ACTIVE_ROLE_KEY = "anatomar_active_role";
export const PORTAL_VIEW_KEY = "anatomar_portal_view";
export const PORTAL_SCROLL_KEY = "anatomar_portal_scroll";
export const THEME_KEY = "anatomar_ui_theme";
export const LANG_KEY = "anatomar_ui_lang";

/** Nhãn đa ngữ: tra theo lang, fallback vi */
export function localized(pair, lang = "vi") {
  if (typeof pair === "string") return pair;
  return (pair && (pair[lang] || pair.vi)) || "";
}

/** Chuẩn hóa mọi biến thể role (db/session/path) về view key của portal */
export function viewFromRole(role) {
  const map = {
    student: "student",
    teacher: "lecturer",
    lecturer: "lecturer",
    admin: "admin",
    visitor: "guest",
    guest: "guest",
  };
  return map[role] || null;
}

/** Ngược lại: view key → role value mà trang con / detectRoleFromPath mong đợi */
export function sessionRoleFromView(view) {
  const map = { student: "student", lecturer: "teacher", admin: "admin", guest: "visitor" };
  return map[view] || "visitor";
}

/* Thứ tự tab trên topnav Trang chủ */
export const VIEWS = [
  { key: "home", label: { vi: "Trang chủ", en: "Home" } },
  { key: "guest", label: { vi: "Khách", en: "Guest" } },
  { key: "student", label: { vi: "Sinh viên", en: "Student" } },
  { key: "lecturer", label: { vi: "Giảng viên", en: "Lecturer" } },
  { key: "admin", label: { vi: "Quản trị", en: "Admin" } },
];

/**
 * Màn hình theo vai trò. `items` dùng chung cho:
 * - role card + hero CTA trên index.html
 * - sidebar trang con qua layout-shell.js (ROLE_CONFIG)
 */
export const ROLE_SCREENS = {
  guest: {
    view: "guest",
    icon: "bi-compass",
    badgeClass: "badge-info",
    title: { vi: "Vai trò Khách (Xem giới hạn)", en: "Guest role (Limited view)" },
    sub: { vi: "Khám phá cơ bản · Không cần đăng ký · Không lưu điểm", en: "Basic exploration · No sign-up · No score saving" },
    items: [
      { file: "visitor-systems-overview.html", icon: "bi-eye", crud: "R", label: { vi: "Hệ cơ quan tổng quan", en: "Body systems overview" } },
      { file: "visitor-organ-preview.html", icon: "bi-box", crud: "R", label: { vi: "Xem thử mô hình mẫu", en: "Sample model preview" } },
      { file: "visitor-topic-suggestion.html", icon: "bi-chat-dots", crud: "C/R", label: { vi: "Gửi đề xuất chủ đề", en: "Submit topic suggestion" } },
    ],
  },
  student: {
    view: "student",
    icon: "bi-mortarboard",
    badgeClass: "badge-success",
    title: { vi: "Vai trò Sinh viên", en: "Student role" },
    sub: { vi: "Yêu cầu tài khoản Sinh viên đã đăng ký", en: "Requires a registered student account" },
    items: [
      { file: "student-dashboard.html", icon: "bi-speedometer2", crud: "R", label: { vi: "Bảng điều khiển", en: "Dashboard" } },
      { file: "student-system-view.html", icon: "bi-diagram-3", crud: "R", label: { vi: "Học theo hệ (SVG)", en: "Learn by system (SVG)" } },
      { file: "student-organ-model.html", icon: "bi-box", crud: "R/U", label: { vi: "Mô hình cơ quan 3D", en: "3D organ model" } },
      { file: "student-flashcards.html", icon: "bi-deck", crud: "R/U", label: { vi: "Thẻ ghi nhớ", en: "Flashcards" } },
      { file: "student-memory-quiz.html", icon: "bi-patch-question", crud: "C/R", label: { vi: "Trắc nghiệm & Thi thử", en: "Quiz & mock exam" } },
    ],
  },
  lecturer: {
    view: "lecturer",
    icon: "bi-easel2",
    badgeClass: "badge-warning",
    title: { vi: "Vai trò Giảng viên", en: "Lecturer role" },
    sub: { vi: "Yêu cầu tài khoản Giảng viên đã đăng ký", en: "Requires a registered lecturer account" },
    items: [
      { file: "teacher-dashboard.html", icon: "bi-speedometer2", crud: "R", label: { vi: "Bảng điều khiển", en: "Dashboard" } },
      { file: "teacher-anatomy-manage.html", icon: "bi-boxes", crud: "CRUD", label: { vi: "Quản lý mô hình", en: "Manage models" } },
      { file: "teacher-quiz-builder.html", icon: "bi-ui-checks", crud: "C/R/U", label: { vi: "Soạn trắc nghiệm", en: "Quiz builder" } },
      { file: "teacher-visual-builder.html", icon: "bi-vector-pen", crud: "CRUD", label: { vi: "Dựng học liệu SVG", en: "SVG lesson builder" } },
      { file: "teacher-student-progress.html", icon: "bi-graph-up-arrow", crud: "R", label: { vi: "Tiến độ sinh viên", en: "Student progress" } },
    ],
  },
  admin: {
    view: "admin",
    icon: "bi-shield-lock",
    badgeClass: "badge-muted",
    title: { vi: "Vai trò Quản trị viên", en: "Admin role" },
    sub: { vi: "Yêu cầu tài khoản Quản trị hệ thống", en: "Requires a system admin account" },
    items: [
      { file: "admin-dashboard.html", icon: "bi-speedometer2", crud: "R", label: { vi: "Bảng điều khiển", en: "Dashboard" } },
      { file: "admin-user-management.html", icon: "bi-people", crud: "CRUD", label: { vi: "Quản lý người dùng", en: "User management" } },
      { file: "admin-body-system-config.html", icon: "bi-diagram-3", crud: "C/R/U", label: { vi: "Cấu hình hệ cơ quan", en: "Body system config" } },
    ],
  },
};

/* Menu DÙNG CHUNG — sidebar trang con + pill cuối Trang chủ */
export const SHARED_MENU = [
  { file: "profile.html", icon: "bi-person-circle", label: { vi: "Hồ sơ cá nhân", en: "Profile" } },
  { file: "settings.html", icon: "bi-gear", label: { vi: "Cài đặt", en: "Settings" } },
  { file: "notifications.html", icon: "bi-bell", label: { vi: "Thông báo", en: "Notifications" } },
  { file: "login.html", icon: "bi-box-arrow-in-right", label: { vi: "Đăng nhập / Đổi vai trò", en: "Sign in / Switch role" } },
];

/**
 * Adapter cho layout-shell.js (trang con giữ nguyên API cũ):
 * { visitor|student|teacher|admin: { label, badgeClass, items:[{file,label,crud}] } }
 */
export function layoutRoleConfig(lang = "vi") {
  const alias = { guest: "visitor", lecturer: "teacher" };
  const out = {};
  Object.values(ROLE_SCREENS).forEach((screen) => {
    out[alias[screen.view] || screen.view] = {
      label: localized(screen.title, lang).replace(/^Vai trò\s/, ""),
      badgeClass: screen.badgeClass,
      items: screen.items.map(({ file, label, crud }) => ({ file, label: localized(label, lang), crud })),
    };
  });
  return out;
}

export function sharedMenu(lang = "vi") {
  return SHARED_MENU.map(({ file, label }) => ({ file, label: localized(label, lang) }));
}
