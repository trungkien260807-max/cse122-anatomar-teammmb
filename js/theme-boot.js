/**
 * AnatomAR — Boot chủ đề Sáng/Tối/Hệ thống (TASK-31)
 * Đọc tùy chọn đã lưu trong trang Cài đặt và áp dụng data-bs-theme trước khi trang hiển thị.
 * TASK-portal-sync: export applyStoredTheme để Trang chủ áp lại ngay khi storage đổi (không reload).
 */
export function applyStoredTheme() {
  const pref = localStorage.getItem("anatomar_ui_theme") || "system";
  const dark =
    pref === "dark" ||
    (pref !== "light" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-bs-theme", dark ? "dark" : "light");
}

applyStoredTheme();
