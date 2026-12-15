/**
 * AnatomAR — Hành vi Studio App Shell (topbar + sidebar) dùng chung cho các trang studio.
 * Nút #btn-sidebar-toggle: thu gọn/mở rộng sidebar trên desktop, drawer + backdrop trên mobile.
 * Nút .nav-toggle (mobile): đóng/mở thanh chuyển vai trò .topbar-center.
 */
const shell = document.getElementById("organ-app-shell");
const sidebar = document.getElementById("organ-sidebar");
const toggleBtn = document.getElementById("btn-sidebar-toggle");
const backdrop = document.getElementById("sidebar-backdrop");

function isDesktopShell() {
  return window.matchMedia("(min-width: 1181px)").matches;
}

function closeDrawer() {
  shell?.classList.remove("sidebar-drawer-open");
  if (backdrop) backdrop.hidden = true;
  toggleBtn?.setAttribute("aria-expanded", "false");
}

function syncToggleState() {
  if (!toggleBtn || !shell) return;
  const open = isDesktopShell()
    ? !shell.classList.contains("is-sidebar-collapsed")
    : shell.classList.contains("sidebar-drawer-open");
  toggleBtn.setAttribute("aria-expanded", String(open));
}

if (shell && toggleBtn) {
  toggleBtn.addEventListener("click", () => {
    if (isDesktopShell()) {
      shell.classList.toggle("is-sidebar-collapsed");
    } else {
      const open = shell.classList.toggle("sidebar-drawer-open");
      if (backdrop) backdrop.hidden = !open;
    }
    syncToggleState();
  });

  backdrop?.addEventListener("click", closeDrawer);
  window.addEventListener("resize", syncToggleState);
  syncToggleState();
}

const navToggle = document.querySelector(".organ-topbar .nav-toggle");
const topbarCenter = document.querySelector(".organ-topbar .topbar-center");
if (navToggle && topbarCenter) {
  navToggle.addEventListener("click", () => {
    const isOpen = topbarCenter.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (shell?.classList.contains("sidebar-drawer-open")) {
    closeDrawer();
    toggleBtn?.focus();
  }
  if (topbarCenter?.classList.contains("is-open")) {
    topbarCenter.classList.remove("is-open");
    navToggle?.setAttribute("aria-expanded", "false");
    navToggle?.focus();
  }
});
