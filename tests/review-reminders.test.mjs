import test from "node:test";
import assert from "node:assert/strict";
import jsonServer from "json-server";
import { dueForReview, startReviewReminders } from "../js/review-reminders.mjs";

const user = {id: "s1", role:"student", email:"student@example.test", emailVerified:true,
  status:"active", notificationPrefs:{emailReminders:true}, reminderStart:"2026-12-01"};
const now = Date.parse("2026-12-04");

test("Scheduler uses the dedicated reminder template and records successful delivery", async t => {
  const db = jsonServer.router({users:[{...user, reminderStart:"2000-01-01"}]}).db;
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    requests.push(JSON.parse(options.body));
    return new Response("OK");
  });
  t.mock.method(globalThis, "setTimeout", () => ({unref(){}}));
  assert.equal(startReviewReminders(db, {REMINDER_SERVICE_ID:"service",
    REMINDER_TEMPLATE_ID:"review", REMINDER_PUBLIC_KEY:"test"}, false), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].template_id, "review");
  assert.equal(requests[0].template_params.to_email, user.email);
  assert.ok(db.getState().users[0].reminderSentAt);
});

test("Review reminder waits 72 hours and is sent once per inactive period", () => {
  assert.equal(dueForReview(user, {}, now-1), false);
  assert.equal(dueForReview(user, {}, now), true);
  const sent = {...user, reminderSentAt:"2026-12-04"};
  assert.equal(dueForReview(sent, {}, Date.parse("2026-12-10")), false);
  for (const key of ["quizAttempts","memorizedMarkers"]) {
    const db = {[key]:[{userId:user.id, updatedAt:"2026-12-05"}]};
    assert.equal(dueForReview(sent, db, Date.parse("2026-12-07")), false);
    assert.equal(dueForReview(sent, db, Date.parse("2026-12-08")), true);
  }
});

test("No reminder without opt-in, active account, verified email or server settings", () => {
  for (const patch of [{notificationPrefs:{}}, {status:"disabled"}, {emailVerified:false}]) {
    assert.equal(dueForReview({...user,...patch}, {}, now), false);
  }
  assert.equal(startReviewReminders(null, {}, false), false);
  assert.equal(startReviewReminders(null, {REMINDER_PUBLIC_KEY:"fake",REMINDER_SERVICE_ID:"fake",
    REMINDER_TEMPLATE_ID:"fake"}, true), false);
});
