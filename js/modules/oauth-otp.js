/**
 * ============================================================================
 * AnatomAR — Module Xác thực Đa phương thức (Firebase OAuth + EmailJS OTP 6 số)
 * - Đăng nhập / Đăng ký qua Google (Gmail), Facebook bằng Firebase Auth SDK thật
 * - Bổ sung hồ sơ lần đầu (chỉ cho phép Sinh viên / Giảng viên, khóa Quản trị viên) -> lưu db.json
 * - Gửi mã xác thực OTP 6 chữ số về Email qua EmailJS + Hộp thư OTP trực quan dự phòng
 * ============================================================================
 */
import { api } from "../api.js";
import {
  OTP_SETTINGS,
  clearRuntimeAuthConfig,
  getEmailJsConfig,
  getFirebaseConfig,
  isEmailJsConfigured,
  isFirebaseConfigured,
  saveRuntimeAuthConfig,
} from "../auth-config.js";
import {
  clearCurrentUser,
  getCurrentUser,
  getRoleLabel,
  validateEmail,
  validateRequired,
} from "./auth.js";

const OTP_STORAGE_PREFIX = "anatomar_otp_challenge:";

const PROVIDER_META = {
  google: {
    key: "google",
    label: "Google (Gmail)",
    shortLabel: "Google",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.24 1.26-.97 2.33-2.06 3.05l3.33 2.58c1.94-1.79 3.06-4.43 3.06-7.55 0-.73-.07-1.43-.19-2.1H12z"/><path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.33-2.58c-.9.6-2.05.96-3.3.96-2.54 0-4.69-1.71-5.46-4.02H3.1v2.66A9.99 9.99 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.54 13.93A5.99 5.99 0 0 1 6.22 12c0-.67.12-1.32.32-1.93V7.41H3.1A9.99 9.99 0 0 0 2 12c0 1.61.39 3.13 1.1 4.59l3.44-2.66z"/><path fill="#4285F4" d="M12 6.05c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.96 3.06 14.7 2 12 2A9.99 9.99 0 0 0 3.1 7.41l3.44 2.66C7.31 7.76 9.46 6.05 12 6.05z"/></svg>`,
  },
  facebook: {
    key: "facebook",
    label: "Facebook",
    shortLabel: "Facebook",
    svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.89h-2.33v6.99A10 10 0 0 0 22 12z"/></svg>`,
  },
};

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

/* ============================================================================
 * 1. RENDER CỤM NÚT ĐĂNG NHẬP GOOGLE / FACEBOOK
 * ============================================================================ */
export function renderSocialAuthButtons(container, { compact = false, onSuccess, onError } = {}) {
  if (!container) return;
  // Warm up the SDK before the click so the popup can open during the user gesture.
  if (isFirebaseConfigured()) getReadyFirebaseAuth().catch(() => {});
  const layoutCls = compact ? "social-auth-grid-2" : "social-auth-stack";

  container.innerHTML = `
    <div class="${layoutCls}">
      ${["google", "facebook"]
        .map((key) => {
          const p = PROVIDER_META[key];
          const text = compact ? p.shortLabel : `Tiếp tục với ${p.label}`;
          return `
            <button
              type="button"
              class="social-auth-btn"
              data-oauth-provider="${p.key}"
              aria-label="Đăng nhập với ${p.label}"
            >
              ${p.svg}
              <span>${text}</span>
            </button>`;
        })
        .join("")}
    </div>
  `;

  container.querySelectorAll("[data-oauth-provider]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const providerKey = btn.getAttribute("data-oauth-provider");
      const allBtns = container.querySelectorAll("[data-oauth-provider]");
      allBtns.forEach((b) => (b.disabled = true));
      try {
        await signInWithSocialProvider(providerKey, { onSuccess, onError });
      } finally {
        allBtns.forEach((b) => (b.disabled = false));
      }
    });
  });
}

/* ============================================================================
 * 2. KẾT NỐI FIREBASE AUTHENTICATION THẬT (GOOGLE / FACEBOOK)
 * ============================================================================ */
let firebaseAuthInstance = null;
let firebaseAuthSignature = "";
let firebaseSdkCache = null;

async function loadFirebaseAuthSdk() {
  if (firebaseSdkCache) return firebaseSdkCache;
  const [appMod, authMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js"),
  ]);
  firebaseSdkCache = { ...appMod, ...authMod };
  return firebaseSdkCache;
}

let initializing;
function getReadyFirebaseAuth() {
  const sig = JSON.stringify(getFirebaseConfig());
  if (firebaseAuthInstance && firebaseSdkCache && firebaseAuthSignature === sig) {
    return Promise.resolve({ auth: firebaseAuthInstance, sdk: firebaseSdkCache });
  }
  if (!initializing) {
    initializing = initializeFirebaseAuth().finally(() => { initializing = null; });
  }
  return initializing;
}

// Khởi tạo sẵn Firebase SDK ngay khi nạp module để click Google/Facebook mở Popup tức thì (không bị trình duyệt chặn)
if (typeof window !== "undefined" && window.location?.protocol !== "file:" && isFirebaseConfigured()) {
  getReadyFirebaseAuth().catch(() => {});
}

async function initializeFirebaseAuth() {
  const cfg = getFirebaseConfig();
  const sig = JSON.stringify(cfg);
  const sdk = await loadFirebaseAuthSdk();

  if (firebaseAuthInstance && firebaseAuthSignature === sig) {
    return { auth: firebaseAuthInstance, sdk };
  }

  const appName = "anatomar-firebase-auth";
  const existing = sdk.getApps().find((a) => a.name === appName);
  if (existing) {
    await sdk.deleteApp(existing);
  }

  const app = sdk.initializeApp(cfg, appName);
  firebaseAuthInstance = sdk.getAuth(app);
  firebaseAuthInstance.languageCode = "vi";
  firebaseAuthSignature = sig;
  return { auth: firebaseAuthInstance, sdk };
}

function mapFirebaseErrorMessage(err, providerLabel) {
  const code = err?.code || "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return `Bạn đã đóng cửa sổ đăng nhập ${providerLabel}.`;
  }
  if (code === "auth/popup-blocked") {
    return `Trình duyệt đã chặn cửa sổ bật lên (Popup) của ${providerLabel}. Vui lòng cho phép Popup trên trang này rồi thử lại.`;
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "Email này đã được liên kết với một phương thức đăng nhập khác trên Firebase. Vui lòng dùng đúng nhà cung cấp ban đầu hoặc bật 'One account per email address' trong Firebase Console.";
  }
  if (code === "auth/operation-not-allowed") {
    return `Phương thức ${providerLabel} chưa được bật (Enable) trong Firebase Console → Authentication → Sign-in method.`;
  }
  if (code === "auth/unauthorized-domain") {
    return `Tên miền hiện tại (${window.location.hostname}) chưa được thêm vào Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === "auth/invalid-api-key") {
    return "Khóa Firebase apiKey không hợp lệ. Vui lòng kiểm tra lại cấu hình Firebase.";
  }
  return err?.message || `Không thể xác thực qua ${providerLabel} lúc này.`;
}

export async function signInWithSocialProvider(providerKey, { onSuccess, onError } = {}) {
  const meta = PROVIDER_META[providerKey] || PROVIDER_META.google;

  if (typeof window !== "undefined" && window.location?.protocol === "file:") {
    const msg = `Đăng nhập ${meta.label} yêu cầu mở web qua Live Server (http://127.0.0.1:5500 hoặc http://localhost:5500) thay vì mở trực tiếp tệp file:///.`;
    if (onError) onError(msg);
    return null;
  }

  if (!isFirebaseConfigured()) {
    openAuthConfigModal({
      highlightProvider: meta.label,
      onSavedRetry: () => signInWithSocialProvider(providerKey, { onSuccess, onError }),
    });
    return null;
  }

  try {
    const sig = JSON.stringify(getFirebaseConfig());
    const { auth, sdk } =
      firebaseAuthInstance && firebaseSdkCache && firebaseAuthSignature === sig
        ? { auth: firebaseAuthInstance, sdk: firebaseSdkCache }
        : await getReadyFirebaseAuth();
    let provider;
    if (providerKey === "facebook") {
      provider = new sdk.FacebookAuthProvider();
      provider.addScope("public_profile");
    } else {
      provider = new sdk.GoogleAuthProvider();
      provider.addScope("email");
      provider.addScope("profile");
      provider.setCustomParameters({ prompt: "select_account" });
    }

    const credential = await sdk.signInWithPopup(auth, provider);
    const fbUser = credential.user;
    const rawEmail =
      fbUser.email ||
      fbUser.providerData?.find((p) => p?.email)?.email ||
      "";
    const displayName =
      fbUser.displayName ||
      fbUser.providerData?.find((p) => p?.displayName)?.displayName ||
      "";

    const users = (await api.list("users")) || [];
    const matched = rawEmail
      ? users.find((u) => (u.email || "").toLowerCase() === rawEmail.trim().toLowerCase())
      : users.find((u) => u.firebaseUid && u.firebaseUid === fbUser.uid);

    if (matched) {
      if (matched.status === "disabled") {
        const msg = "Tài khoản này đã bị vô hiệu hóa bởi Quản trị viên.";
        if (onError) onError(msg);
        return null;
      }

      let updatedUser = matched;
      if (!matched.firebaseUid || !matched.authProvider) {
        try {
          updatedUser = await api.update("users", matched.id, {
            firebaseUid: fbUser.uid,
            authProvider: matched.authProvider || providerKey,
            emailVerified: true,
          });
        } catch {
          updatedUser = matched;
        }
      }

      if (onSuccess) onSuccess({ ...updatedUser, authProvider: providerKey }, { isNewUser: false, provider: meta });
      return updatedUser;
    }

    // Lần đầu đăng nhập qua MXH -> mở modal bổ sung Vai trò (Sinh viên / Giảng viên) & Lớp/Bộ môn
    return await openOAuthOnboardingModal({
      providerMeta: meta,
      firebaseUid: fbUser.uid,
      initialName: displayName,
      initialEmail: rawEmail,
      onComplete: (createdUser) => {
        if (onSuccess) onSuccess(createdUser, { isNewUser: true, provider: meta });
      },
      onError,
    });
  } catch (err) {
    const friendly = mapFirebaseErrorMessage(err, meta.label);
    if (onError) onError(friendly);
    return null;
  }
}

/* ============================================================================
 * 3. MODAL BỔ SUNG HỒ SƠ LẦN ĐẦU CHO TÀI KHOẢN GOOGLE / FACEBOOK
 *    (Khóa chặt không cho phép tự gán vai trò Quản trị viên)
 * ============================================================================ */
function openOAuthOnboardingModal({
  providerMeta,
  firebaseUid,
  initialName,
  initialEmail,
  onComplete,
  onError,
}) {
  return new Promise((resolve) => {
    document.getElementById("anatomar-oauth-onboard-modal")?.remove();

    const emailLocked = Boolean(initialEmail && !validateEmail(initialEmail));
    const wrapper = document.createElement("div");
    wrapper.id = "anatomar-oauth-onboard-modal";
    wrapper.className = "anatomar-overlay-modal";
    wrapper.setAttribute("role", "dialog");
    wrapper.setAttribute("aria-modal", "true");
    wrapper.setAttribute("aria-labelledby", "oauth-onboard-title");

    wrapper.innerHTML = `
      <div class="anatomar-overlay-card">
        <div class="anatomar-overlay-head">
          <div>
            <h2 id="oauth-onboard-title" class="anatomar-overlay-title">Hoàn tất hồ sơ lần đầu — AnatomAR</h2>
            <p class="anatomar-overlay-sub">Xác thực ${esc(providerMeta.label)} thành công! Vui lòng chọn vai trò học tập/giảng dạy để lưu tài khoản vào hệ thống.</p>
          </div>
          <button type="button" class="pt-icon-btn btn btn-sm btn-light" data-close-onboard aria-label="Đóng">✕</button>
        </div>

        <div class="oauth-profile-chip">
          ${providerMeta.svg}
          <div style="min-width:0">
            <div style="font-weight:700;font-size:0.86rem;color:#0f172a">${esc(initialName || "Tài khoản mới")}</div>
            <div style="font-size:0.77rem;color:#64748b;overflow:hidden;text-overflow:ellipsis">${esc(initialEmail || "Cần bổ sung địa chỉ email")}</div>
          </div>
          <span class="oauth-provider-pill">Đã xác thực ${esc(providerMeta.shortLabel)}</span>
        </div>

        <form id="oauth-onboard-form" novalidate>
          <div class="mb-3">
            <label class="form-label fw-bold small" for="onboard-fullname">Họ và tên <span class="text-danger">*</span></label>
            <input id="onboard-fullname" type="text" class="form-control" value="${esc(initialName)}" placeholder="Ví dụ: Nguyễn Minh Anh" required />
          </div>

          <div class="mb-3">
            <label class="form-label fw-bold small" for="onboard-email">Email liên kết <span class="text-danger">*</span></label>
            <input id="onboard-email" type="email" class="form-control" value="${esc(initialEmail)}" ${emailLocked ? "readonly" : ""} placeholder="ten@gmail.com" required />
          </div>

          <div class="config-grid-2 mb-3">
            <div>
              <label class="form-label fw-bold small" for="onboard-role">Vai trò đăng ký <span class="text-danger">*</span></label>
              <select id="onboard-role" class="form-select">
                <option value="student">Sinh viên</option>
                <option value="teacher">Giảng viên</option>
              </select>
            </div>
            <div>
              <label id="onboard-unit-label" class="form-label fw-bold small" for="onboard-unit">Lớp học phần <span class="text-danger">*</span></label>
              <input id="onboard-unit" type="text" class="form-control" placeholder="Ví dụ: Y1-K47" required />
            </div>
          </div>

          <p class="small text-secondary mb-3" style="font-size:0.77rem">
            <i class="bi bi-shield-lock" aria-hidden="true"></i> Lưu ý bảo mật: Vai trò <strong>Quản trị viên</strong> không thể tự tạo qua mạng xã hội.
          </p>

          <div id="onboard-error" class="alert alert-danger py-2 px-3 small" role="alert" hidden></div>

          <div class="d-flex justify-content-end gap-2">
            <button type="button" class="btn btn-outline-secondary btn-sm px-3" data-close-onboard>Hủy</button>
            <button type="submit" id="btn-onboard-submit" class="btn btn-sm px-3 text-white fw-semibold" style="background:#0d9488">
              Hoàn tất &amp; Vào hệ thống
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(wrapper);

    const roleSelect = wrapper.querySelector("#onboard-role");
    const unitLabel = wrapper.querySelector("#onboard-unit-label");
    const unitInput = wrapper.querySelector("#onboard-unit");
    const nameInput = wrapper.querySelector("#onboard-fullname");
    const emailInput = wrapper.querySelector("#onboard-email");
    const errBox = wrapper.querySelector("#onboard-error");
    const submitBtn = wrapper.querySelector("#btn-onboard-submit");

    roleSelect.addEventListener("change", () => {
      const isTeacher = roleSelect.value === "teacher";
      unitLabel.innerHTML = isTeacher
        ? 'Bộ môn / Khoa <span class="text-danger">*</span>'
        : 'Lớp học phần <span class="text-danger">*</span>';
      unitInput.placeholder = isTeacher ? "Ví dụ: Bộ môn Giải phẫu học" : "Ví dụ: Y1-K47";
    });

    const close = (val = null) => {
      wrapper.remove();
      resolve(val);
    };

    wrapper.querySelectorAll("[data-close-onboard]").forEach((b) =>
      b.addEventListener("click", () => close(null))
    );

    wrapper.querySelector("#oauth-onboard-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      errBox.hidden = true;

      const fullName = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const role = roleSelect.value === "teacher" ? "teacher" : "student";
      const unit = unitInput.value.trim();

      const msg =
        validateRequired(fullName, "họ và tên") ||
        (fullName.length < 2 ? "Họ và tên phải từ 2 ký tự trở lên." : "") ||
        validateEmail(email) ||
        validateRequired(unit, role === "teacher" ? "bộ môn / khoa" : "lớp học phần");

      if (msg) {
        errBox.textContent = msg;
        errBox.hidden = false;
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Đang lưu tài khoản...";
      try {
        const users = (await api.list("users")) || [];
        const dup = users.find((u) => (u.email || "").toLowerCase() === email);
        if (dup) {
          if (dup.status === "disabled") {
            throw new Error("Tài khoản gắn với email này đang bị vô hiệu hóa.");
          }
          onComplete?.(dup);
          close(dup);
          return;
        }

        const payload = {
          fullName,
          email,
          role,
          status: "active",
          authProvider: providerMeta.key,
          firebaseUid,
          emailVerified: true,
          createdAt: new Date().toISOString(),
        };
        if (role === "teacher") payload.department = unit;
        else payload.className = unit;

        const created = await api.create("users", payload);
        onComplete?.(created);
        close(created);
      } catch (err) {
        const errText = err.message || "Không thể lưu hồ sơ người dùng.";
        errBox.textContent = errText;
        errBox.hidden = false;
        if (onError) onError(errText);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Hoàn tất & Vào hệ thống";
      }
    });

    (nameInput.value ? unitInput : nameInput).focus();
  });
}

/* ============================================================================
 * 4. MODAL HƯỚNG DẪN & DÁN NHANH KHÓA CẤU HÌNH FIREBASE AUTH + EMAILJS OTP
 * ============================================================================ */
function parseFirebaseSnippet(raw) {
  const text = (raw || "").trim();
  if (!text) return null;
  const pick = (key) => {
    const m = text.match(new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`));
    return m ? m[1].trim() : "";
  };
  const apiKey = pick("apiKey");
  const authDomain = pick("authDomain");
  const projectId = pick("projectId");
  const appId = pick("appId");
  if (!apiKey && !projectId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: pick("storageBucket"),
    messagingSenderId: pick("messagingSenderId"),
    appId,
  };
}

export function openAuthConfigModal({ highlightProvider = "", onSavedRetry = null } = {}) {
  document.getElementById("anatomar-auth-config-modal")?.remove();

  const fb = getFirebaseConfig();
  const ej = getEmailJsConfig();
  const fbReady = isFirebaseConfigured();
  const ejReady = isEmailJsConfigured();

  const modal = document.createElement("div");
  modal.id = "anatomar-auth-config-modal";
  modal.className = "anatomar-overlay-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "auth-config-modal-title");

  modal.innerHTML = `
    <div class="anatomar-overlay-card">
      <div class="anatomar-overlay-head">
        <div>
          <h2 id="auth-config-modal-title" class="anatomar-overlay-title">
            Cấu hình Firebase OAuth &amp; EmailJS OTP
          </h2>
          <p class="anatomar-overlay-sub">
            ${
              highlightProvider
                ? `Để mở cửa sổ đăng nhập thật với <strong>${esc(highlightProvider)}</strong>, hãy dán cấu hình Firebase của bạn vào bên dưới (hoặc điền trong file <code>js/auth-config.js</code>).`
                : `Quản lý khóa kết nối Firebase Auth (Google, Facebook) và EmailJS gửi mã OTP 6 chữ số.`
            }
          </p>
        </div>
        <button type="button" class="pt-icon-btn btn btn-sm btn-light" data-close-cfg aria-label="Đóng">✕</button>
      </div>

      <div class="config-status-row">
        <span class="config-status-pill ${fbReady ? "is-ok" : "is-pending"}">
          <i class="bi ${fbReady ? "bi-check-circle-fill" : "bi-exclamation-circle-fill"}"></i>
          Firebase OAuth: ${fbReady ? `Đã cấu hình (${esc(fb.projectId)})` : "Chưa điền khóa"}
        </span>
        <span class="config-status-pill ${ejReady ? "is-ok" : "is-pending"}">
          <i class="bi ${ejReady ? "bi-check-circle-fill" : "bi-envelope-exclamation-fill"}"></i>
          EmailJS OTP: ${ejReady ? "Gửi Email thật" : "Đang dùng Hộp thư OTP dự phòng"}
        </span>
      </div>

      <div class="config-guide-steps">
        <strong>Hướng dẫn lấy khóa nhanh (3 phút):</strong>
        <ol>
          <li><strong>Firebase (Google/FB):</strong> Vào <code>console.firebase.google.com</code> → Tạo Web App (<code>&lt;/&gt;</code>) → copy đoạn <code>firebaseConfig</code> dán vào ô bên dưới. Bật <em>Authentication → Sign-in method</em> cho <strong>Google</strong>, <strong>Facebook</strong> (App ID/Secret Meta) và thêm <code>localhost</code> / <code>127.0.0.1</code> vào <em>Authorized domains</em>.</li>
          <li><strong>EmailJS (Gửi OTP thật về Gmail):</strong> Vào <code>emailjs.com</code> → kết nối Gmail Service → tạo Template có biến <code>{{to_email}}</code>, <code>{{to_name}}</code>, <code>{{otp_code}}</code> → dán <code>Public Key</code>, <code>Service ID</code>, <code>Template ID</code>.</li>
        </ol>
      </div>

      <form id="auth-runtime-config-form" novalidate>
        <div class="mb-2">
          <label class="form-label fw-bold small mb-1" for="cfg-fb-snippet">Dán nhanh cả đoạn <code>firebaseConfig</code> (tự tách trường):</label>
          <textarea id="cfg-fb-snippet" class="form-control form-control-sm" rows="2" placeholder='const firebaseConfig = { apiKey: "AIza...", authDomain: "...firebaseapp.com", projectId: "...", appId: "..." };'></textarea>
        </div>

        <div class="config-grid-2 mb-3">
          <div>
            <label class="form-label small fw-semibold mb-1" for="cfg-fb-apikey">Firebase apiKey</label>
            <input id="cfg-fb-apikey" type="text" class="form-control form-control-sm" value="${esc(fb.apiKey)}" placeholder="AIzaSy..." />
          </div>
          <div>
            <label class="form-label small fw-semibold mb-1" for="cfg-fb-domain">Firebase authDomain</label>
            <input id="cfg-fb-domain" type="text" class="form-control form-control-sm" value="${esc(fb.authDomain)}" placeholder="ten-du-an.firebaseapp.com" />
          </div>
          <div>
            <label class="form-label small fw-semibold mb-1" for="cfg-fb-project">Firebase projectId</label>
            <input id="cfg-fb-project" type="text" class="form-control form-control-sm" value="${esc(fb.projectId)}" placeholder="ten-du-an" />
          </div>
          <div>
            <label class="form-label small fw-semibold mb-1" for="cfg-fb-appid">Firebase appId</label>
            <input id="cfg-fb-appid" type="text" class="form-control form-control-sm" value="${esc(fb.appId)}" placeholder="1:123456:web:abcdef" />
          </div>
        </div>

        <hr class="my-2" />

        <div class="config-grid-2 mb-3">
          <div>
            <label class="form-label small fw-semibold mb-1" for="cfg-ej-pubkey">EmailJS Public Key</label>
            <input id="cfg-ej-pubkey" type="text" class="form-control form-control-sm" value="${esc(ej.publicKey)}" placeholder="Ví dụ: user_xYz123..." />
          </div>
          <div>
            <label class="form-label small fw-semibold mb-1" for="cfg-ej-service">EmailJS Service ID</label>
            <input id="cfg-ej-service" type="text" class="form-control form-control-sm" value="${esc(ej.serviceId)}" placeholder="service_xxxxxxx" />
          </div>
          <div style="grid-column: 1 / -1">
            <label class="form-label small fw-semibold mb-1" for="cfg-ej-template">EmailJS Template ID</label>
            <input id="cfg-ej-template" type="text" class="form-control form-control-sm" value="${esc(ej.templateId)}" placeholder="template_xxxxxxx" />
          </div>
        </div>

        <div id="cfg-feedback" class="small mb-2" hidden></div>

        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <button type="button" id="btn-cfg-reset" class="btn btn-outline-danger btn-sm">Xóa khóa lưu trên trình duyệt</button>
          <div class="d-flex gap-2">
            <button type="button" class="btn btn-outline-secondary btn-sm" data-close-cfg>Đóng</button>
            <button type="submit" class="btn btn-sm text-white fw-semibold px-3" style="background:#0d9488">
              ${onSavedRetry ? "Lưu cấu hình & Kết nối ngay" : "Lưu cấu hình"}
            </button>
          </div>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const snippetEl = modal.querySelector("#cfg-fb-snippet");
  const apiKeyEl = modal.querySelector("#cfg-fb-apikey");
  const domainEl = modal.querySelector("#cfg-fb-domain");
  const projectEl = modal.querySelector("#cfg-fb-project");
  const appIdEl = modal.querySelector("#cfg-fb-appid");
  const pubKeyEl = modal.querySelector("#cfg-ej-pubkey");
  const serviceEl = modal.querySelector("#cfg-ej-service");
  const templateEl = modal.querySelector("#cfg-ej-template");
  const feedbackEl = modal.querySelector("#cfg-feedback");

  snippetEl.addEventListener("input", () => {
    const parsed = parseFirebaseSnippet(snippetEl.value);
    if (!parsed) return;
    if (parsed.apiKey) apiKeyEl.value = parsed.apiKey;
    if (parsed.authDomain) domainEl.value = parsed.authDomain;
    if (parsed.projectId) projectEl.value = parsed.projectId;
    if (parsed.appId) appIdEl.value = parsed.appId;
  });

  const close = () => modal.remove();
  modal.querySelectorAll("[data-close-cfg]").forEach((b) => b.addEventListener("click", close));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });

  modal.querySelector("#btn-cfg-reset").addEventListener("click", () => {
    clearRuntimeAuthConfig();
    firebaseAuthInstance = null;
    firebaseAuthSignature = "";
    apiKeyEl.value = "";
    domainEl.value = "";
    projectEl.value = "";
    appIdEl.value = "";
    pubKeyEl.value = "";
    serviceEl.value = "";
    templateEl.value = "";
    feedbackEl.className = "small text-warning fw-semibold mb-2";
    feedbackEl.textContent = "Đã xóa khóa lưu tạm trên trình duyệt (sẽ dùng giá trị trong js/auth-config.js).";
    feedbackEl.hidden = false;
  });

  modal.querySelector("#auth-runtime-config-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const snippetParsed = parseFirebaseSnippet(snippetEl.value) || {};
    saveRuntimeAuthConfig({
      firebase: {
        apiKey: apiKeyEl.value.trim() || snippetParsed.apiKey || "",
        authDomain: domainEl.value.trim() || snippetParsed.authDomain || "",
        projectId: projectEl.value.trim() || snippetParsed.projectId || "",
        storageBucket: snippetParsed.storageBucket || "",
        messagingSenderId: snippetParsed.messagingSenderId || "",
        appId: appIdEl.value.trim() || snippetParsed.appId || "",
      },
      emailjs: {
        publicKey: pubKeyEl.value.trim(),
        serviceId: serviceEl.value.trim(),
        templateId: templateEl.value.trim(),
      },
    });
    firebaseAuthInstance = null;
    firebaseAuthSignature = "";
    close();
    if (onSavedRetry && isFirebaseConfigured()) {
      onSavedRetry();
    }
  });
}

export function bindAuthConfigTriggers(root = document) {
  root.querySelectorAll("[data-open-auth-config]").forEach((btn) => {
    if (btn.dataset.cfgBound === "true") return;
    btn.dataset.cfgBound = "true";
    btn.addEventListener("click", () => openAuthConfigModal());
  });
}

export function syncAuthPageTopbar(activeAction = "") {
  const slot = document.getElementById("auth-page-nav-slot");
  if (!slot) return;

  const user = getCurrentUser();
  if (!user) {
    slot.innerHTML = `
      <a href="./register.html" class="pt-btn ${
        activeAction === "register" ? "pt-btn-primary is-current" : "pt-btn-outline"
      }">Đăng ký</a>
      <a href="./login.html" class="pt-btn ${
        activeAction === "login" ? "pt-btn-primary is-current" : "pt-btn-primary"
      }">Đăng nhập</a>
    `;
    return;
  }

  slot.innerHTML = `
    <span class="pt-user-chip">
      <span class="pt-user-name">${esc(user.fullName || user.name)}</span>
      <span class="pt-role-badge">${esc(user.roleLabel || getRoleLabel(user.role))}</span>
    </span>
    <button type="button" id="btn-auth-topbar-logout" class="pt-btn pt-btn-outline">
      <i class="bi bi-box-arrow-right" aria-hidden="true"></i> Đăng xuất
    </button>
  `;

  slot.querySelector("#btn-auth-topbar-logout")?.addEventListener("click", () => {
    clearCurrentUser();
    window.location.reload();
  });
}

/* ============================================================================
 * 5. GỬI & XÁC THỰC MÃ OTP 6 CHỮ SỐ QUA EMAIL (EMAILJS + HỘP THƯ DỰ PHÒNG)
 * ============================================================================ */
function generateSixDigitOtp() {
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getOtpStorageKey(purpose, email) {
  return `${OTP_STORAGE_PREFIX}${purpose}:${(email || "").trim().toLowerCase()}`;
}

function readOtpChallenge(purpose, email) {
  try {
    const raw = sessionStorage.getItem(getOtpStorageKey(purpose, email));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeOtpChallenge(purpose, email, data) {
  sessionStorage.setItem(getOtpStorageKey(purpose, email), JSON.stringify(data));
}

export function clearOtpChallenge(purpose, email) {
  sessionStorage.removeItem(getOtpStorageKey(purpose, email));
}

export function getOtpRemainingInfo(purpose, email) {
  const ch = readOtpChallenge(purpose, email);
  if (!ch) return { exists: false, expiryLeftSec: 0, cooldownLeftSec: 0 };
  const now = Date.now();
  return {
    exists: true,
    expiryLeftSec: Math.max(0, Math.ceil((ch.expiresAt - now) / 1000)),
    cooldownLeftSec: Math.max(0, Math.ceil((ch.resendAvailableAt - now) / 1000)),
  };
}

function showVisualOtpInboxToast({ email, fullName, code, purposeLabel, fallbackNote, onAutoFill }) {
  document.getElementById("anatomar-otp-inbox-toast")?.remove();

  const toast = document.createElement("aside");
  toast.id = "anatomar-otp-inbox-toast";
  toast.className = "anatomar-otp-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");

  toast.innerHTML = `
    <div class="anatomar-otp-toast-head">
      <span><i class="bi bi-envelope-check-fill" aria-hidden="true"></i> Hộp thư đến Email OTP (Dự phòng)</span>
      <button type="button" class="anatomar-otp-toast-close" aria-label="Đóng hộp thư OTP">✕</button>
    </div>
    <div class="anatomar-otp-toast-body">
      <div class="anatomar-otp-mail-meta">
        <div><strong>Tới:</strong> ${esc(fullName ? `${fullName} <${email}>` : email)}</div>
        <div><strong>Chủ đề:</strong> Mã xác thực ${esc(purposeLabel)} AnatomAR</div>
      </div>
      <div>Mã OTP 6 chữ số của bạn (hiệu lực <strong>02:00</strong>):</div>
      <div class="anatomar-otp-code-box">
        <span class="anatomar-otp-code-digits" data-otp-preview-code>${esc(code)}</span>
        <button type="button" class="anatomar-otp-autofill-btn" data-otp-autofill>
          Điền mã ngay
        </button>
      </div>
      <div class="text-secondary" style="font-size:0.73rem;line-height:1.4">
        ${esc(
          fallbackNote ||
            "Chế độ hộp thư trực quan kích hoạt khi chưa điền khóa EmailJS hoặc khi chấm bài Offline."
        )}
        <button type="button" class="btn btn-link btn-sm p-0 ms-1 align-baseline" style="font-size:0.73rem;color:#0f766e" data-toast-open-cfg>Gắn key EmailJS thật</button>
      </div>
    </div>
  `;

  document.body.appendChild(toast);

  toast.querySelector(".anatomar-otp-toast-close")?.addEventListener("click", () => toast.remove());
  toast.querySelector("[data-toast-open-cfg]")?.addEventListener("click", () => {
    openAuthConfigModal();
  });
  toast.querySelector("[data-otp-autofill]")?.addEventListener("click", () => {
    if (typeof onAutoFill === "function") {
      onAutoFill(code);
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
  });
}

export async function sendVerificationOtp({
  email,
  fullName = "",
  purpose = "register",
  onAutoFill = null,
}) {
  const emailNorm = (email || "").trim().toLowerCase();
  const existing = readOtpChallenge(purpose, emailNorm);
  const now = Date.now();

  if (existing && existing.resendAvailableAt > now) {
    const waitSec = Math.ceil((existing.resendAvailableAt - now) / 1000);
    throw new Error(`Vui lòng đợi ${waitSec} giây trước khi yêu cầu gửi lại mã mới.`);
  }

  const code = generateSixDigitOtp();
  const expiresAt = now + OTP_SETTINGS.expirySeconds * 1000;
  const resendAvailableAt = now + OTP_SETTINGS.resendCooldownSeconds * 1000;

  writeOtpChallenge(purpose, emailNorm, {
    code,
    email: emailNorm,
    purpose,
    createdAt: now,
    expiresAt,
    resendAvailableAt,
    attempts: 0,
  });

  const purposeLabel =
    purpose === "change_password" ? "Đổi mật khẩu" :
    purpose === "reset_password" ? "Đặt lại mật khẩu" : "Đăng ký tài khoản mới";

  if (isEmailJsConfigured()) {
    const ej = getEmailJsConfig();
    try {
      const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: ej.serviceId,
          template_id: ej.templateId,
          user_id: ej.publicKey,
          template_params: {
            to_email: emailNorm,
            to_name: fullName || emailNorm,
            otp_code: code,
            purpose: purposeLabel,
            expiry_minutes: String(Math.round(OTP_SETTINGS.expirySeconds / 60)),
          },
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(detail || `HTTP ${response.status}`);
      }

      document.getElementById("anatomar-otp-inbox-toast")?.remove();
      return {
        sentVia: "emailjs",
        expiresAt,
        resendAvailableAt,
      };
    } catch (err) {
      showVisualOtpInboxToast({
        email: emailNorm,
        fullName,
        code,
        purposeLabel,
        fallbackNote: `Không gửi được qua EmailJS (${err.message || "lỗi mạng"}) — đã chuyển sang hộp thư dự phòng.`,
        onAutoFill,
      });
      return {
        sentVia: "fallback",
        expiresAt,
        resendAvailableAt,
      };
    }
  }

  showVisualOtpInboxToast({
    email: emailNorm,
    fullName,
    code,
    purposeLabel,
    onAutoFill,
  });

  return {
    sentVia: "visual-inbox",
    expiresAt,
    resendAvailableAt,
  };
}

export function verifyOtpCode({ email, purpose = "register", inputCode }) {
  const emailNorm = (email || "").trim().toLowerCase();
  const cleaned = String(inputCode || "").trim();

  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, message: "Vui lòng nhập đủ 6 chữ số mã xác thực OTP." };
  }

  const challenge = readOtpChallenge(purpose, emailNorm);
  if (!challenge) {
    return {
      valid: false,
      message: "Chưa có mã xác thực hoặc phiên xác thực đã kết thúc. Vui lòng bấm Gửi lại mã.",
    };
  }

  if (Date.now() > challenge.expiresAt) {
    return {
      valid: false,
      message: "Mã OTP đã hết hạn (quá 2 phút). Vui lòng bấm Gửi lại mã mới.",
    };
  }

  if (challenge.attempts >= OTP_SETTINGS.maxAttempts) {
    return {
      valid: false,
      message: "Bạn đã nhập sai quá 5 lần. Vui lòng bấm Gửi lại mã mới để tiếp tục.",
    };
  }

  if (cleaned !== challenge.code) {
    challenge.attempts += 1;
    writeOtpChallenge(purpose, emailNorm, challenge);
    const left = Math.max(0, OTP_SETTINGS.maxAttempts - challenge.attempts);
    return {
      valid: false,
      message:
        left > 0
          ? `Mã xác thực OTP không chính xác (còn ${left} lần thử).`
          : "Bạn đã nhập sai quá số lần quy định. Vui lòng bấm Gửi lại mã mới.",
    };
  }

  clearOtpChallenge(purpose, emailNorm);
  document.getElementById("anatomar-otp-inbox-toast")?.remove();
  return { valid: true, message: "" };
}

/* ============================================================================
 * 6. WIDGET 6 Ô NHẬP MÃ OTP (HỖ TRỢ GÕ TỪNG SỐ, BACKSPACE & DÁN 6 SỐ)
 * ============================================================================ */
export function bindSixDigitOtpWidget(container, { onComplete } = {}) {
  if (!container) return null;

  container.innerHTML = Array.from({ length: 6 })
    .map(
      (_, idx) => `
      <input
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="1"
        class="otp-digit-input"
        data-otp-idx="${idx}"
        aria-label="Chữ số OTP thứ ${idx + 1}"
        autocomplete="${idx === 0 ? "one-time-code" : "off"}"
      />`
    )
    .join("");

  const inputs = Array.from(container.querySelectorAll(".otp-digit-input"));

  const getCode = () => inputs.map((i) => i.value.trim()).join("");
  const setInvalid = (flag) => {
    inputs.forEach((i) => {
      if (flag) i.setAttribute("aria-invalid", "true");
      else i.removeAttribute("aria-invalid");
    });
  };
  const setCode = (codeStr) => {
    const digits = String(codeStr || "")
      .replace(/\D/g, "")
      .slice(0, 6)
      .split("");
    inputs.forEach((inp, idx) => {
      inp.value = digits[idx] || "";
    });
    setInvalid(false);
    const focusIdx = Math.min(digits.length, 5);
    inputs[focusIdx]?.focus();
    if (digits.length === 6 && typeof onComplete === "function") {
      onComplete(digits.join(""));
    }
  };

  inputs.forEach((inp, idx) => {
    inp.addEventListener("input", () => {
      const digit = inp.value.replace(/\D/g, "").slice(-1);
      inp.value = digit;
      setInvalid(false);
      if (digit && idx < 5) {
        inputs[idx + 1].focus();
        inputs[idx + 1].select();
      }
      const full = getCode();
      if (full.length === 6 && typeof onComplete === "function") {
        onComplete(full);
      }
    });

    inp.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !inp.value && idx > 0) {
        inputs[idx - 1].value = "";
        inputs[idx - 1].focus();
      } else if (e.key === "ArrowLeft" && idx > 0) {
        inputs[idx - 1].focus();
      } else if (e.key === "ArrowRight" && idx < 5) {
        inputs[idx + 1].focus();
      }
    });

    inp.addEventListener("paste", (e) => {
      const pasted = (e.clipboardData?.getData("text") || "").replace(/\D/g, "");
      if (!pasted) return;
      e.preventDefault();
      setCode(pasted);
    });
  });

  return {
    getCode,
    setCode,
    setInvalid,
    clear: () => {
      inputs.forEach((i) => (i.value = ""));
      setInvalid(false);
    },
    focusFirst: () => inputs[0]?.focus(),
  };
}

export function formatSecondsMMSS(totalSec) {
  const s = Math.max(0, Number(totalSec) || 0);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
