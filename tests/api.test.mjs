import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, writeFileSync, readFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const sample = { id: "sample", email: "example@test.invalid", status: "active", password: "test-only" };
function storage() {
  const data = new Map();
  return { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key) };
}
globalThis.sessionStorage = storage();
globalThis.localStorage = storage();

test("HTTP errors and dropped writes never update the local copy", async t => {
  const { api, STORAGE_KEY } = await import("../js/api.js?errors");
  localStorage.setItem(STORAGE_KEY, '{"users":[]}');
  t.mock.method(globalThis, "fetch", async url => {
    if (url.endsWith("/health")) return Response.json({ anatomar: true });
    if (url.endsWith("/missing")) return new Response(null, { status: 404 });
    if (url.endsWith("/offline")) throw new TypeError("offline");
    return new Response(null, { status: 500 });
  });
  await assert.rejects(api.create("users", sample), { status: 500 });
  await assert.rejects(api.archive("users", "sample"), { status: 500 });
  await assert.rejects(api.remove("users", "missing"), { status: 404 });
  await assert.rejects(api.update("users", "offline", {}), /offline/);
  assert.equal(localStorage.getItem(STORAGE_KEY), '{"users":[]}');
});

test("local migration, password change, lock and missing delete", async () => {
  sessionStorage.setItem("anatomar_api_mode", "local-storage");
  const { api, STORAGE_KEY } = await import("../js/api.js?local");
  localStorage.setItem(STORAGE_KEY, JSON.stringify({users:[sample]}));
  assert.equal((await api.login(sample.email, sample.password)).id, sample.id);
  assert.ok(!localStorage.getItem(STORAGE_KEY).includes(sample.password));
  assert.ok(!("passwordHash" in (await api.list("users"))[0]));
  await api.update("users", sample.id, {password:"changed"});
  assert.equal(await api.login(sample.email, sample.password), null);
  assert.ok(await api.login(sample.email, "changed"));
  await api.archive("users", sample.id, "disabled");
  assert.equal(await api.login(sample.email, "changed"), null);
  await assert.rejects(api.remove("users", "missing"), {status:404});
});

test("JSON Server migrates and redacts credentials, verifies login and persists updates", async t => {
  const dir = mkdtempSync(join(tmpdir(), "anatomar-"));
  const file = join(dir, "db.json");
  writeFileSync(file, JSON.stringify({ users: [sample] }));
  const child = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, ANATOMAR_DB:file, PORT:"0" }, stdio:["ignore","pipe","inherit"]
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    unlinkSync(file);
    rmdirSync(dir);
  });
  const port = await Promise.race([
    once(child.stdout, "data").then(([data]) => data.toString().trim().split(" ").pop()),
    once(child, "exit").then(() => { throw Error("Server stopped"); })
  ]);
  const origin = "http://127.0.0.1:" + port;
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", (url, options) =>
    realFetch(url.replace("http://127.0.0.1:3000", origin), options));
  sessionStorage.removeItem("anatomar_api_mode");
  const { api, API_BASE_URL } = await import("../js/api.js?server");
  assert.equal(API_BASE_URL, "http://127.0.0.1:3000");
  assert.equal((await api.login(sample.email, sample.password)).id, sample.id);
  const created = await api.create("users", {...sample, id:"other", email:"other@test.invalid"});
  assert.equal(created.hasPassword, true);
  const disk = () => JSON.parse(readFileSync(file, "utf8")).users;
  assert.notEqual(disk()[0].passwordHash, disk()[1].passwordHash);
  assert.ok(disk().every(user => !("password" in user)));
  assert.ok(!(await (await fetch(origin + "/db")).text()).includes("passwordHash"));
  assert.ok(!("passwordHash" in (await api.list("users"))[0]));
  await api.update("users", sample.id, {password:"changed"});
  assert.equal(await api.login(sample.email, sample.password), null);
  assert.ok(await api.login(sample.email, "changed"));
  await api.archive("users", sample.id, "disabled");
  assert.equal(await api.login(sample.email, "changed"), null);
  await assert.rejects(api.remove("users", "missing"), {status:404});
});

test("demo isolates sample roles and leaves the source database untouched", async t => {
  const dir = mkdtempSync(join(tmpdir(), "anatomar-demo-"));
  const file = join(dir, "db.json");
  const original = JSON.stringify({users:[sample], quizAttempts:[{id:"private"}]});
  writeFileSync(file, original);
  const child = spawn(process.execPath, ["server.mjs", "--demo"], {
    env: {...process.env, ANATOMAR_DB:file, PORT:"0"}, stdio:["ignore","pipe","inherit"]
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    unlinkSync(file);
    rmdirSync(dir);
  });
  const port = await Promise.race([
    once(child.stdout, "data").then(([data]) => data.toString().trim().split(" ").pop()),
    once(child, "exit").then(() => { throw Error("Demo stopped"); })
  ]);
  const url = "http://127.0.0.1:" + port;
  assert.deepEqual(await (await fetch(url + "/quizAttempts")).json(), []);
  for (const role of ["student", "teacher", "admin"]) {
    const res = await fetch(url + "/login", {method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({email:role+"@example.test", password:"AnatomAR123!"})});
    const user = await res.json();
    assert.equal(user.role, role);
    assert.equal(user.passwordHash, undefined);
  }
  const created = await fetch(url + "/quizAttempts", {method:"POST", headers:{"Content-Type":"application/json"}, body:"{}"});
  assert.equal(created.status, 201);
  assert.equal(readFileSync(file, "utf8"), original);
});

test("standard npx json-server CLI (without /health or /login) works seamlessly", async t => {
  const dir = mkdtempSync(join(tmpdir(), "anatomar-raw-js-"));
  const file = join(dir, "db.json");
  writeFileSync(file, JSON.stringify({ users: [sample], bodySystems: [{ id: "sys-01", name: "Hệ tuần hoàn" }] }));
  const cli = join(process.cwd(), "node_modules", "json-server", "lib", "cli", "bin.js");
  const port = String(39000 + Math.floor(Math.random() * 1000));
  const child = spawn(process.execPath, [cli, "--watch", file, "--port", port, "--host", "127.0.0.1", "--quiet"], {
    stdio: ["ignore", "pipe", "pipe"]
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    try { unlinkSync(file); rmdirSync(dir); } catch {}
  });
  const origin = "http://127.0.0.1:" + port;
  const realFetch = globalThis.fetch;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await realFetch(origin + "/bodySystems");
      if (r.ok) break;
    } catch {}
    await new Promise(res => setTimeout(res, 100));
  }
  t.mock.method(globalThis, "fetch", (url, options) =>
    realFetch(url.replace("http://127.0.0.1:3000", origin), options));
  sessionStorage.removeItem("anatomar_api_mode");
  localStorage.removeItem("anatomar_api_mode");
  const { api } = await import("../js/api.js?raw-json-server");
  assert.equal((await api.checkServerStatus()).mode, "json-server");
  assert.equal((await api.login(sample.email, sample.password)).id, sample.id);
  const created = await api.create("users", { ...sample, id: "raw-2", email: "raw2@test.invalid" });
  assert.equal(created.hasPassword, true);
  assert.ok(!("passwordHash" in (await api.list("users"))[0]));
  await api.update("users", sample.id, { password: "changed-raw" });
  assert.equal(await api.login(sample.email, sample.password), null);
  assert.ok(await api.login(sample.email, "changed-raw"));
});


test("Import offline students and teachers once, then list new registrations", async t => {
  const dir = mkdtempSync(join(tmpdir(), "anatomar-sync-"));
  const file = join(dir, "db.json");
  writeFileSync(file, JSON.stringify({users:[]}));
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {...process.env, ANATOMAR_DB:file, PORT:"0"}, stdio:["ignore","pipe","inherit"]
  });
  t.after(async () => {
    delete globalThis.window;
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    unlinkSync(file);
    rmdirSync(dir);
  });
  const port = (await once(child.stdout, "data"))[0].toString().trim().split(" ").pop();
  const realFetch = globalThis.fetch;
  globalThis.window = {location:{hostname:"127.0.0.1"}};
  t.mock.method(globalThis, "fetch", (url, options) =>
    realFetch(url.replace(":3017/", ":" + port + "/"), {...options,
      headers:{...options.headers, Origin:"http://127.0.0.1:5500"}}));
  const {api, STORAGE_KEY} = await import("../js/api.js?sync");
  const accounts = ["student","teacher","admin"].map(role => ({
    ...sample, role, id:role, fullName:role, email:role+"@example.test"
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify({users:[...accounts,{...accounts[0], id:"duplicate"}]}));
  assert.deepEqual((await api.list("users")).map(u=>u.role), ["student","teacher"]);
  assert.equal((await api.login(accounts[0].email, sample.password)).id,"student");
  await api.create("users",{...sample, role:"teacher", fullName:"New"});
  assert.equal((await api.list("users")).length,3);
  const disk = JSON.parse(readFileSync(file,"utf8")).users;
  assert.equal(disk.length,3);
  assert.ok(disk.every(u=>u.passwordHash && !u.password));
});
