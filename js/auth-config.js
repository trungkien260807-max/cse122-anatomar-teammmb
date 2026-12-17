/**
 * ============================================================================
 * AnatomAR — Cấu hình tập trung Xác thực Đa phương thức (Firebase OAuth & EmailJS OTP)
 * ============================================================================
 *
 * HƯỚNG DẪN LẤY KHÓA CẤU HÌNH:
 *
 * 1. FIREBASE AUTHENTICATION (Đăng nhập thật với Google / Facebook):
 *    - Bước 1: Truy cập https://console.firebase.google.com/ -> Tạo project mới.
 *    - Bước 2: Vào Project Settings (biểu tượng bánh răng) -> mục "Your apps" -> chọn Web (</>)
 *              để lấy đối tượng `firebaseConfig` (apiKey, authDomain, projectId, appId) dán vào dưới đây.
 *    - Bước 3: Vào Build -> Authentication -> Get started -> tab "Sign-in method":
 *        + Google (Gmail): Bật Enable -> chọn Project support email -> Save.
 *        + Facebook: Bật Enable -> điền App ID & App Secret từ https://developers.facebook.com/
 *          và dán OAuth redirect URI của Firebase (`https://<project-id>.firebaseapp.com/__/auth/handler`)
 *          vào Facebook Login Settings.
 *    - Bước 4: Vào Authentication -> Settings -> Authorized domains: đảm bảo có `localhost` và `127.0.0.1`.
 *
 * 2. EMAILJS (Gửi mã OTP 6 chữ số thật về hộp thư Email khi Đăng ký / Quên mật khẩu):
 *    - Bước 1: Đăng ký miễn phí tại https://www.emailjs.com/ (200 email/tháng miễn phí).
 *    - Bước 2: Vào "Email Services" -> Add New Service -> chọn Gmail -> lấy `serviceId`.
 *    - Bước 3: Vào "Email Templates" -> Create New Template:
 *        + Trường "To Email" đặt là: {{to_email}}
 *        + Nội dung thư dùng các biến: {{to_name}}, {{otp_code}}, {{purpose}}, {{expiry_minutes}}
 *        + Lưu lại và lấy `templateId`.
 *    - Bước 4: Vào "Account" -> mục API Keys -> lấy `Public Key` dán vào `publicKey`.
 *
 * LƯU Ý: Bạn có thể điền trực tiếp vào hằng số dưới đây HOẶC bấm nút "Cấu hình OAuth & OTP"
 *        ngay trên hộp thoại Đăng nhập của web để dán khóa nhanh vào trình duyệt.
 */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAg9c_xxUoGAtEjoqL3LaX0AZbAo0Ut-Gk",
  authDomain: "anatomar-btl17.firebaseapp.com",
  projectId: "anatomar-btl17",
  storageBucket: "anatomar-btl17.firebasestorage.app",
  messagingSenderId: "838374463454",
  appId: "1:838374463454:web:855e8783367a610150af4f",
};

export const EMAILJS_CONFIG = {
  publicKey: "283RBFoIVDS-QOhOA",
  serviceId: "service_2bv1nxn",
  templateId: "template_0znupal",
};

export const OTP_SETTINGS = {
  digits: 6,
  expirySeconds: 120, // Mã OTP có hiệu lực trong 2 phút (120 giây)
  resendCooldownSeconds: 60, // Cho phép gửi lại mã sau 60 giây
  maxAttempts: 5, // Tối đa 5 lần nhập sai cho mỗi mã
};

const RUNTIME_CONFIG_KEY = "anatomar_runtime_auth_config";

function readRuntimeOverride() {
  try {
    const raw = localStorage.getItem(RUNTIME_CONFIG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getFirebaseConfig() {
  const raw = readRuntimeOverride().firebase || {};
  const validOverride =
    typeof raw.apiKey === "string" &&
    raw.apiKey.trim().startsWith("AIza") &&
    typeof raw.authDomain === "string" &&
    raw.authDomain.trim().includes(".") &&
    typeof raw.projectId === "string" &&
    raw.projectId.trim().length > 2;
  const override = validOverride ? raw : {};
  return {
    apiKey: (override.apiKey || FIREBASE_CONFIG.apiKey || "").trim(),
    authDomain: (override.authDomain || FIREBASE_CONFIG.authDomain || "").trim(),
    projectId: (override.projectId || FIREBASE_CONFIG.projectId || "").trim(),
    storageBucket: (override.storageBucket || FIREBASE_CONFIG.storageBucket || "").trim(),
    messagingSenderId: (
      override.messagingSenderId ||
      FIREBASE_CONFIG.messagingSenderId ||
      ""
    ).trim(),
    appId: (override.appId || FIREBASE_CONFIG.appId || "").trim(),
  };
}

export function isFirebaseConfigured() {
  const cfg = getFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId);
}

export function getEmailJsConfig() {
  const override = readRuntimeOverride().emailjs || {};
  return {
    publicKey: (override.publicKey || EMAILJS_CONFIG.publicKey || "").trim(),
    serviceId: (override.serviceId || EMAILJS_CONFIG.serviceId || "").trim(),
    templateId: (override.templateId || EMAILJS_CONFIG.templateId || "").trim(),
  };
}

export function isEmailJsConfigured() {
  const cfg = getEmailJsConfig();
  return Boolean(cfg.publicKey && cfg.serviceId && cfg.templateId);
}

export function saveRuntimeAuthConfig({ firebase, emailjs } = {}) {
  const current = readRuntimeOverride();
  const next = {
    firebase: firebase ? { ...(current.firebase || {}), ...firebase } : current.firebase || {},
    emailjs: emailjs ? { ...(current.emailjs || {}), ...emailjs } : current.emailjs || {},
  };
  localStorage.setItem(RUNTIME_CONFIG_KEY, JSON.stringify(next));
}

export function clearRuntimeAuthConfig() {
  localStorage.removeItem(RUNTIME_CONFIG_KEY);
}
