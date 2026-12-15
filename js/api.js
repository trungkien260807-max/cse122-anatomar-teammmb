/**
 * AnatomAR Mock API Client (TASK-03)
 * - Ưu tiên gọi JSON Server tại http://localhost:3000 nếu đang chạy.
 * - Tự động fallback sang nạp db.json + lưu CRUD trong localStorage khi chưa bật JSON Server.
 */
export const API_BASE_URL = "http://localhost:3000";
export const STORAGE_KEY = "anatomar_mock_db_v2";

export const CORE_ENTITIES = [
  "users",
  "bodySystems",
  "organs",
  "organModels",
  "quizQuestions",
  "quizAttempts",
  "flashcards",
  "memorizedMarkers",
];

function getDbJsonPath() {
  return window.location.pathname.includes("/pages/") ? "../db.json" : "./db.json";
}

async function ensureLocalDb() {
  localStorage.removeItem("anatomar_mock_db_v1");
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    return JSON.parse(cached);
  }
  const res = await fetch(getDbJsonPath());
  if (!res.ok) {
    throw new Error("Không thể nạp tệp dữ liệu mẫu db.json");
  }
  const data = await res.json();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
}

function saveLocalDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

async function tryRemote(endpoint, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(`${API_BASE_URL}/${endpoint}`, {
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      ...options,
    });
    if (!response.ok) {
      throw new Error(`API lỗi (${response.status})`);
    }
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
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
    try {
      await tryRemote("bodySystems");
      return { mode: "json-server", url: API_BASE_URL };
    } catch {
      return { mode: "local-storage", url: getDbJsonPath() };
    }
  },

  async list(entity, params = {}) {
    const query = new URLSearchParams(params).toString();
    const endpoint = query ? `${entity}?${query}` : entity;
    try {
      return await tryRemote(endpoint);
    } catch {
      const db = await ensureLocalDb();
      return filterItems(db[entity] || [], params);
    }
  },

  async getById(entity, id) {
    try {
      return await tryRemote(`${entity}/${id}`);
    } catch {
      const db = await ensureLocalDb();
      const found = (db[entity] || []).find((item) => item.id === id);
      if (!found) throw new Error(`Không tìm thấy bản ghi ${id}`);
      return found;
    }
  },

  async create(entity, payload) {
    const now = new Date().toISOString();
    const record = {
      id: payload.id || `${entity.slice(0, 3)}-${Date.now()}`,
      ...payload,
      createdAt: now,
      updatedAt: now,
    };

    try {
      return await tryRemote(entity, {
        method: "POST",
        body: JSON.stringify(record),
      });
    } catch {
      const db = await ensureLocalDb();
      db[entity] = db[entity] || [];
      db[entity].push(record);
      saveLocalDb(db);
      return record;
    }
  },

  async update(entity, id, patch) {
    const updatedPatch = { ...patch, updatedAt: new Date().toISOString() };
    try {
      return await tryRemote(`${entity}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(updatedPatch),
      });
    } catch {
      const db = await ensureLocalDb();
      const items = db[entity] || [];
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) throw new Error(`Không tìm thấy bản ghi ${id}`);
      items[index] = { ...items[index], ...updatedPatch };
      saveLocalDb(db);
      return items[index];
    }
  },

  /**
   * Xóa mềm theo quy tắc §09 (Lưu trữ / Vô hiệu hóa / Hủy)
   */
  async archive(entity, id, statusValue = "archived") {
    return this.update(entity, id, { status: statusValue });
  },

  async remove(entity, id) {
    try {
      await tryRemote(`${entity}/${id}`, { method: "DELETE" });
      return true;
    } catch {
      const db = await ensureLocalDb();
      db[entity] = (db[entity] || []).filter((item) => item.id !== id);
      saveLocalDb(db);
      return true;
    }
  },

  async resetLocalCache() {
    localStorage.removeItem(STORAGE_KEY);
    return ensureLocalDb();
  },
};
