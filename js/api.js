import { protect, matches, publicUser } from "./password.mjs";
export let API_BASE_URL = "http://127.0.0.1:3000";
export const STORAGE_KEY = "anatomar_shared_v1";

export const CORE_ENTITIES = [
  "users",
  "bodySystems",
  "organs",
  "organModels",
  "quizQuestions",
  "quizAttempts",
  "flashcards",
  "memorizedMarkers",
  "notifications",
];

function getDbJsonPath() {
  return window.location.pathname.includes("/pages/") ? "../db.json" : "./db.json";
}

let connection;
async function useServer(health, base) {
  API_BASE_URL = base;
  sessionStorage.setItem("anatomar_api_mode", "json-server");
  if (health.accountSync && typeof window !== "undefined" &&
      ["127.0.0.1", "localhost"].includes(window.location.hostname)) {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const { users } = await local(db => db);
        for (const u of users || []) {
          if (!["student", "teacher", "lecturer"].includes(u.role) || !u.id ||
              String(u.id).startsWith("demo-")) continue;
          const key = "anatomar_synced:" + base + ":" + u.id;
          if (localStorage.getItem(key)) continue;
          const { id, role, email, status, className, department, authProvider,
            createdAt, updatedAt, passwordHash } = u;
          try {
            await remote("sync-accounts", { method: "POST", body: JSON.stringify({
              id, role, email, status, className, department, authProvider,
              createdAt, updatedAt, passwordHash, fullName: u.fullName || u.name
            }) });
            localStorage.setItem(key, "1");
          } catch (error) { console.warn("Chưa đồng bộ được tài khoản", error.status); }
        }
      }
    } catch { console.warn("Không đọc được tài khoản cục bộ"); }
  }
  return "json-server";
}
async function selectMode() {
  // Hỗ trợ đồng thời 3 chế độ trong từng phiên tab (không lưu cứng vào localStorage
  // để khi tắt server cổng 3000 mở lại Live Server vẫn tự chuyển mượt về localStorage):
  // 1) "json-server"     — npm run api (server.mjs có /health & /login bảo vệ mật khẩu phía server)
  // 2) "raw-json-server" — npx json-server --watch db.json --port 3000 (chuẩn môn CSE122)
  // 3) "local-storage"   — Live Server / GitHub Pages (nạp db.json + lưu CRUD vào localStorage)
  const key = "anatomar_api_mode";
  localStorage.removeItem(key);
  // Recheck the server on page load when another app may own port 3000.
  const browser = typeof window !== "undefined";
  if (browser) {
    const alternate = "http://127.0.0.1:3017";
    const health = await remote("health", {}, alternate).catch(() => null);
    if (health?.anatomar === true) {
      return useServer(health, alternate);
    }
  }
  const saved = browser ? null : sessionStorage.getItem(key);
  if (saved === "local-storage" || saved === "json-server" || saved === "raw-json-server") {
    return saved;
  }
  let health;
  try {
    health = await remote("health");
  } catch (error) {
    if (error instanceof TypeError) {
      sessionStorage.setItem(key, "local-storage");
      return "local-storage";
    }
    if (error?.status === 404) {
      const probe = await remote("bodySystems?_limit=1").catch(() => null);
      if (Array.isArray(probe)) {
        sessionStorage.setItem(key, "raw-json-server");
        return "raw-json-server";
      }
    }
    throw error;
  }
  if (!health?.anatomar) throw new Error("Hãy chạy npm run api hoặc npx json-server --watch db.json --port 3000.");
  return useServer(health, API_BASE_URL);
}

async function getMode() {
  connection ??= selectMode().catch(error => { connection = null; throw error; });
  return connection;
}

async function remote(endpoint, options = {}, base = API_BASE_URL) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + "/" + endpoint, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store", signal: controller.signal, ...options
    });
    if (!response.ok) {
      const error = new Error("API lỗi (" + response.status + ")");
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : await response.json();
  } finally { clearTimeout(timeout); }
}

function saveLocalDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

async function migrate(db) {
  if (db.users?.some(u => "password" in u)) {
    db.users = await Promise.all(db.users.map(protect));
    saveLocalDb(db);
  }
  return db;
}

let queue = Promise.resolve();
function local(action) {
  const result = queue.then(async () => {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) return action(await migrate(JSON.parse(cached)));
    const response = await fetch(getDbJsonPath(), { cache: "no-store" });
    if (!response.ok) throw new Error("Không thể nạp db.json");
    const db = await migrate(await response.json());
    saveLocalDb(db);
    return action(db);
  });
  queue = result.catch(() => {});
  return result;
}

if (typeof localStorage !== "undefined" && localStorage.getItem(STORAGE_KEY)?.includes('"password"')) {
  local(() => {}).catch(() => console.error("Không thể chuyển đổi mật khẩu cục bộ"));
}

function expose(entity, item) {
  return entity === "users" && item ? publicUser(item) : item;
}

function findIndex(items, id) {
  const index = items.findIndex(item => String(item.id) === String(id));
  if (index < 0) throw Object.assign(new Error("Không tìm thấy bản ghi"), { status: 404 });
  return index;
}

function filterItems(items, params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  if (!entries.length) return items;
  return items.filter((item) =>
    entries.every(([key, val]) => String(item[key] ?? "").toLowerCase() === String(val).toLowerCase())
  );
}

export const api = {
  async checkServerStatus() {
    const mode = await getMode();
    if (mode === "json-server") {
      const health = await remote("health");
      return { mode: "json-server", url: API_BASE_URL, reminders: Boolean(health.reminders) };
    }
    if (mode === "raw-json-server") {
      await remote("bodySystems?_limit=1");
      return { mode: "json-server", url: API_BASE_URL };
    }
    return { mode: "local-storage", url: getDbJsonPath() };
  },

  async login(email, password) {
    return api.verifyPassword(email, password);
  },

  async verifyPassword(email, password) {
    email = email.trim().toLowerCase();
    const mode = await getMode();
    if (mode === "json-server") {
      return remote("login", {
        method: "POST", body: JSON.stringify({ email, password })
      });
    }
    if (mode === "raw-json-server") {
      const users = await remote("users");
      let user = (users || []).find(u => u.email?.toLowerCase() === email);
      if (!user || user.status !== "active") return null;
      if ("password" in user && !user.passwordHash) {
        user = await protect(user);
        await remote("users/" + encodeURIComponent(user.id), {
          method: "PUT", body: JSON.stringify(user)
        });
      }
      return await matches(user, password) ? publicUser(user) : null;
    }
    return local(async db => {
      const user = db.users.find(u => u.email?.toLowerCase() === email);
      return user?.status === "active" && await matches(user, password) ? publicUser(user) : null;
    });
  },

  async list(entity, params = {}) {
    const query = new URLSearchParams(params).toString();
    const mode = await getMode();
    if (mode === "json-server") {
      return remote(entity + (query ? "?" + query : ""));
    }
    if (mode === "raw-json-server") {
      const items = await remote(entity + (query ? "?" + query : ""));
      return filterItems((items || []).map(item => expose(entity, item)), params);
    }
    return local(db => filterItems((db[entity] || []).map(item => expose(entity, item)), params));
  },

  async getById(entity, id) {
    const mode = await getMode();
    if (mode === "json-server") {
      return remote(entity + "/" + encodeURIComponent(id));
    }
    if (mode === "raw-json-server") {
      return expose(entity, await remote(entity + "/" + encodeURIComponent(id)));
    }
    return local(db => {
      const items = db[entity] || [];
      return expose(entity, items[findIndex(items, id)]);
    });
  },

  async create(entity, payload) {
    const now = new Date().toISOString();
    const record = { ...payload, id: payload.id || entity.slice(0, 3) + "-" + crypto.randomUUID(),
      createdAt: now, updatedAt: now };
    const mode = await getMode();
    if (mode === "json-server") {
      const created = await remote(entity, { method: "POST", body: JSON.stringify(record) });
      if (entity === "users") {
        // Registration already succeeded. Polling still works if browser storage is full.
        try { localStorage.setItem("anatomar_users_updated", String(Date.now())); }
        catch { console.warn("Không thể thông báo cho tab quản trị"); }
      }
      return created;
    }
    if (mode === "raw-json-server") {
      let body = { ...record };
      if (entity === "users") {
        delete body.passwordHash;
        delete body.hasPassword;
        body = await protect(body);
      }
      return expose(entity, await remote(entity, { method: "POST", body: JSON.stringify(body) }));
    }
    return local(async db => {
      const items = db[entity] ??= [];
      if (items.some(item => item.id === record.id)) throw new Error("ID đã tồn tại");
      const saved = entity === "users" ? await protect(record) : record;
      items.push(saved);
      saveLocalDb(db);
      return expose(entity, saved);
    });
  },

  async update(entity, id, patch) {
    const changes = { ...patch, updatedAt: new Date().toISOString() };
    const mode = await getMode();
    if (mode === "json-server") {
      return remote(entity + "/" + encodeURIComponent(id), {
        method: "PATCH", body: JSON.stringify(changes)
      });
    }
    if (mode === "raw-json-server") {
      let body = { ...changes };
      if (entity === "users") {
        delete body.passwordHash;
        delete body.hasPassword;
        body = await protect(body);
      }
      return expose(entity, await remote(entity + "/" + encodeURIComponent(id), {
        method: "PATCH", body: JSON.stringify(body)
      }));
    }
    return local(async db => {
      const items = db[entity] || [];
      const index = findIndex(items, id);
      const safe = entity === "users" ? await protect(changes) : changes;
      items[index] = { ...items[index], ...safe };
      saveLocalDb(db);
      return expose(entity, items[index]);
    });
  },

  archive(entity, id, status = "archived") {
    return this.update(entity, id, { status });
  },

  async remove(entity, id) {
    const mode = await getMode();
    if (mode === "json-server" || mode === "raw-json-server") {
      await remote(entity + "/" + encodeURIComponent(id), { method: "DELETE" });
      return true;
    }
    return local(db => {
      const items = db[entity] || [];
      items.splice(findIndex(items, id), 1);
      saveLocalDb(db);
      return true;
    });
  },

  resetLocalCache() {
    localStorage.removeItem(STORAGE_KEY);
    return local(db => ({ ...db, users: db.users.map(publicUser) }));
  }
};
