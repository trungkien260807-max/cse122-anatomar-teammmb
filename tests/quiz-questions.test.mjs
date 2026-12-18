import test from "node:test";
import assert from "node:assert/strict";
import { loadPublishedQuestions } from "../js/modules/quiz-questions.js";

test("Practice and exam pools only include published questions", async () => {
  const published = ["practice", "exam"].map(pool => ({ pool, status: "published" }));
  const api = {
    async list(entity, params) {
      assert.equal(entity, "quizQuestions");
      assert.deepEqual(params, { status: "published" });
      return published.flatMap(q => [q, { pool: q.pool, status: "pending" },
        { pool: q.pool, status: "archived" }, { pool: q.pool }]);
    },
  };
  assert.deepEqual(await loadPublishedQuestions(api), published);
});

test("An unpublished question bank produces an empty list", async () => {
  const api = { list: async () => [{ status: "pending" }, { status: "archived" }] };
  assert.deepEqual(await loadPublishedQuestions(api), []);
});
