import test from "node:test";
import assert from "node:assert/strict";

function storage() {
  const data = new Map();
  return { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key) };
}
globalThis.sessionStorage = storage();
globalThis.localStorage = storage();
globalThis.location = { pathname: "/pages/student-dashboard.html" };
globalThis.window = { location, addEventListener() {} };
globalThis.document = {
  body: { style: {}, dataset: {} }, documentElement: { setAttribute() {} },
  addEventListener() {}, querySelectorAll: () => [],
  querySelector: () => ({ children: [], appendChild() {} }),
  createElement: () => ({ style: {} })
};
const { api } = await import("../js/api.js");
const { setCurrentUser, getCurrentUser } = await import("../js/modules/auth.js");
const session = { id: "one", role: "student", email: "student@test.invalid", status: "active" };

for (const [name, changes] of Object.entries({
  active: {}, disabled: {status:"disabled"}, changedRole: {role:"teacher"}, deleted:null
})) {
  test("page access for " + name, async t => {
    setCurrentUser(session);
    t.mock.method(globalThis, "setInterval", () => 0);
    t.mock.method(api, "getById", async () => {
      if (!changes) throw Object.assign(Error(), {status:404});
      return {...session, ...changes};
    });
    const { accessReady } = await import("../js/modules/page-access.js?" + name);
    assert.equal(await accessReady, name === "active");
    assert.equal(Boolean(getCurrentUser()), name === "active");
  });
}

test("student sees a role error on all admin pages without losing the session", async t => {
  setCurrentUser({...session, fullName:"Sample"});
  t.mock.method(api, "getById", async () => session);
  for (const page of ["dashboard", "user-management", "body-system-config"]) {
    location.pathname = "/pages/admin-" + page + ".html";
    let gate;
    document.querySelector = () => ({children:[], appendChild(node){ gate=node; }});
    document.createElement = () => ({style:{}, querySelector:()=>({})});
    const {accessReady} = await import("../js/modules/page-access.js?" + page);
    assert.equal(await accessReady, false);
    assert.match(gate.innerHTML, /Không đúng phân quyền vai trò/);
    assert.equal(getCurrentUser().id, session.id);
  }
});

test("notification preferences are isolated and ignore legacy shared values", async () => {
  const {readNotifPrefs, saveNotifPrefs} = await import("../js/modules/account-settings.js");
  localStorage.setItem("anatomar_notif_prefs", '{"examIntegrity":false}');
  saveNotifPrefs("one", { examIntegrity:false, emailReminders:true });
  assert.equal(readNotifPrefs("two").examIntegrity, true);
  assert.equal(readNotifPrefs("two").emailReminders, false);
  assert.equal(readNotifPrefs("one").examIntegrity, false);
});

test("only successful sign-ins add history, with separate lists per user", async t => {
  globalThis.localStorage = storage();
  const {readHistory, clearPreviousLogins} = await import("../js/modules/account-settings.js");
  t.mock.method(api, "verifyPassword", async (id, pass) => pass === "ok" ? {id} : null);
  await api.login("one","bad");
  await api.verifyPassword("one","ok");
  assert.equal(readHistory("one").length,0);
  for (const id of ["one","two","one"]) setCurrentUser(await api.login(id,"ok"));
  assert.equal(readHistory("one").length,2);
  assert.equal(readHistory("two").length,1);
  clearPreviousLogins("one");
  assert.equal(readHistory("one").length,1);
  assert.equal(readHistory("two").length,1);
});

test("editing a profile keeps the current temporary session without adding history", async () => {
  const {readHistory} = await import("../js/modules/account-settings.js");
  const user = {...session, id:"profile-test", fullName:"Test"};
  setCurrentUser(user, {remember:false});
  const started = getCurrentUser().loginAt;
  setCurrentUser({...user, fullName:"Updated"}, {refresh:true});
  assert.equal(getCurrentUser().fullName, "Updated");
  assert.equal(getCurrentUser().loginAt, started);
  assert.equal(readHistory(user.id).length, 1);
  assert.equal(readHistory(user.id)[0].remember, false);
});
