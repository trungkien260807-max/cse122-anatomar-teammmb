/**
 * AnatomAR — Tiện ích dùng chung cho toàn hệ thống
 */
export function renderState(container, type, message) {
  if (!container) return;
  const labels = {
    loading: "Đang tải dữ liệu...",
    empty: "Chưa có dữ liệu phù hợp.",
    error: "Đã xảy ra lỗi khi tải dữ liệu.",
  };
  container.innerHTML = `
    <div class="state-box ${type === "error" ? "is-error" : ""}" role="status">
      <p>${message || labels[type] || ""}</p>
    </div>
  `;
}

export function highlightActiveNav() {
  const currentFile = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach((link) => {
    const hrefFile = link.getAttribute("href")?.split("/").pop();
    if (hrefFile === currentFile) {
      link.setAttribute("aria-current", "page");
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  highlightActiveNav();
});
