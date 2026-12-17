import test from "node:test";
import assert from "node:assert/strict";
import { findOAuthUser } from "../js/modules/oauth-match.js";

const linked = { firebaseUid: "abc", email: "old@example.test" };
const existing = { email: " Other@example.test " };
const users = [existing, linked];

test("Returning Firebase user keeps their profile even when email changes", () => {
  for (const email of ["new@example.test", "other@example.test", "", null]) {
    assert.equal(findOAuthUser(users, "abc", email), linked);
  }
});

test("Match existing email before onboarding a new UID", () => {
  assert.equal(findOAuthUser(users, "xyz", "OTHER@example.test"), existing);
  assert.equal(findOAuthUser(users, "xyz", "new@example.test"), undefined);
  assert.equal(findOAuthUser(users, "xyz", ""), undefined);
});
