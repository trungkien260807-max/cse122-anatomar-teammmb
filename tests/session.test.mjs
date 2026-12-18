import test from "node:test";
import assert from "node:assert/strict";

function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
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
  active: {}, disabled: {status:"disabled"}, changedRole: {role:"teacher"},
  revoked: {sessionVersion:"new-version"}, deleted:null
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
  const originalPath = location.pathname;
  t.after(() => { location.pathname = originalPath; });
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

test("Revocation keeps the current temporary login and rejects an older snapshot", async t => {
  location.pathname = "/pages/settings.html";
  const { keepCurrentSession } = await import("../js/modules/auth.js");
  const { readHistory } = await import("../js/modules/account-settings.js");
  setCurrentUser({ ...session, id: "current" }, {remember:false});
  const user = getCurrentUser();
  const old = { ...user };
  assert.equal(keepCurrentSession(user, "v2"), true);
  assert.equal(keepCurrentSession(old, "stale"), false);
  assert.equal(getCurrentUser().sessionVersion, "v2");
  assert.equal(readHistory(user.id).length, 1);
  assert.equal(localStorage.getItem("anatomar_auth_user"), null);
  t.mock.method(globalThis, "setInterval", () => 0);
  t.mock.method(api, "getById", async () => user);
  assert.equal(await (await import("../js/modules/page-access.js?kept")).accessReady, true);
});

test("Preferences independently filter progress, system news and exam warnings", async () => {
  const {allowsNotification} = await import("../js/modules/account-settings.js");
  const prefs = {learningActivity:false, adminAnnouncements:true, examIntegrity:true};
  assert.equal(allowsNotification({type:"progress"}, prefs), false);
  assert.equal(allowsNotification({type:"system"}, prefs), true);
  assert.equal(allowsNotification({type:"system"}, {...prefs, adminAnnouncements:false}), false);
  assert.equal(allowsNotification({type:"exam-proctoring", severity:"warning"}, prefs), true);
  assert.equal(allowsNotification({type:"exam-proctoring", severity:"success"}, prefs), false);
});

test("Change-password OTP rejects invalid, cancelled, expired and reused codes", async () => {
  const {verifyOtpCode, clearOtpChallenge} = await import("../js/modules/oauth-otp.js");
  const purpose = "change_password", email = "example@test.invalid";
  const seed = expiresAt => sessionStorage.setItem("anatomar_otp_challenge:" + purpose + ":" + email,
    JSON.stringify({ code:"123456", expiresAt, attempts:0 }));
  const verify = (inputCode = "123456") => verifyOtpCode({purpose, email, inputCode}).valid;
  seed(Date.now() - 100);
  assert.equal(verify(), false);
  seed(Date.now() + 60000);
  clearOtpChallenge(purpose, email);
  assert.equal(verify(), false);
  seed(Date.now() + 60000);
  assert.equal(verify("000000"), false);
  document.getElementById = () => null;
  assert.equal(verify(), true);
  assert.equal(verify(), false);
});
