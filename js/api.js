/**
 * AnatomAR Mock API Client
 * - Ưu tiên gọi JSON Server tại http://localhost:3000 nếu đang chạy.
 * - Tự động fallback sang nạp db.json + lưu CRUD trong localStorage khi mở bằng Live Server.
 */
const API_BASE_URL = "http://localhost:3000";
const STORAGE_KEY = "anatomar_mock_db_v1";

function getDbJsonPath() {
  return window.location.pathname.includes("/pages/") ? "../db.json" : "./db.json";
}

async function ensureLocalDb() {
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
  const response = await fetch(`${API_BASE_URL}/${endpoint}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    throw new Error(`API lỗi (${response.status})`);
  }
  return response.json();
}

export const api = {
  async list(entity) {
    try {
      return await tryRemote(entity);
    } catch {
      const db = await ensureLocalDb();
      return db[entity] || [];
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

  async resetLocalCache() {
    localStorage.removeItem(STORAGE_KEY);
    return ensureLocalDb();
  },
};
