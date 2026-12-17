const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

async function derive(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: encoder.encode(salt)
  }, key, 256);
  return "pbkdf2-sha256$600000$" + salt + "$" + hex(new Uint8Array(bits));
}

export async function protect(record) {
  const { password, ...rest } = record;
  if (password === undefined) return rest;
  if (typeof password !== "string" || !password) throw new Error("Mật khẩu không hợp lệ");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { ...rest, passwordHash: await derive(password, salt) };
}

export async function matches(user, password) {
  const stored = user?.passwordHash;
  if (!stored || typeof password !== "string") return false;
  const computed = await derive(password, stored.split("$")[2]);
  let diff = computed.length ^ stored.length;
  for (let i = 0; i < computed.length; i++) diff |= computed.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}

export function publicUser({ password, passwordHash, ...user }) {
  return { ...user, hasPassword: Boolean(passwordHash) };
}
