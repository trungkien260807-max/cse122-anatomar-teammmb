import { protect, matches, publicUser } from "./password.mjs";
export const API_BASE_URL = "http://127.0.0.1:3000";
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
async function selectMode() {
  // Once a tab has used the server, an outage must never redirect writes to a local copy.
  const key = "anatomar_api_mode";
  const saved = sessionStorage.getItem(key) || localStorage.getItem(key);
  if (saved === "local-storage" || saved === "json-server") return saved;
  let health;
  try {
    health = await remote("health");
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    sessionStorage.setItem(key, "local-storage");
    return "local-storage";
  }
  if (!health?.anatomar) throw new Error("Hãy chạy npm run api.");
  localStorage.setItem(key, "json-server");
  return "json-server";
}

async function isRemote() {
  connection ??= selectMode().catch(error => { connection = null; throw error; });
  return (await connection) === "json-server";
}

async function remote(endpoint, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(API_BASE_URL + "/" + endpoint, {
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
  return entity === "users" ? publicUser(item) : item;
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
    if (await isRemote()) {
      await remote("health");
      return { mode: "json-server", url: API_BASE_URL };
    }
    return { mode: "local-storage", url: getDbJsonPath() };
  },

  async login(email, password) {
    return api.verifyPassword(email, password);
  },

  async verifyPassword(email, password) {
    email = email.trim().toLowerCase();
    if (await isRemote()) return remote("login", {
      method: "POST", body: JSON.stringify({ email, password })
    });
    return local(async db => {
      const user = db.users.find(u => u.email?.toLowerCase() === email);
      return user?.status === "active" && await matches(user, password) ? publicUser(user) : null;
    });
  },

  async list(entity, params = {}) {
    const query = new URLSearchParams(params).toString();
    if (await isRemote()) return remote(entity + (query ? "?" + query : ""));
    return local(db => filterItems((db[entity] || []).map(item => expose(entity, item)), params));
  },

  async getById(entity, id) {
    if (await isRemote()) return remote(entity + "/" + encodeURIComponent(id));
    return local(db => {
      const items = db[entity] || [];
      return expose(entity, items[findIndex(items, id)]);
    });
  },

  async create(entity, payload) {
    const now = new Date().toISOString();
    const record = { ...payload, id: payload.id || entity.slice(0, 3) + "-" + crypto.randomUUID(),
      createdAt: now, updatedAt: now };
    if (await isRemote()) return remote(entity, { method: "POST", body: JSON.stringify(record) });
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
    if (await isRemote()) return remote(entity + "/" + encodeURIComponent(id), {
      method: "PATCH", body: JSON.stringify(changes)
    });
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
    if (await isRemote()) {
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
