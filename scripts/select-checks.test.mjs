import test from "node:test";
import assert from "node:assert/strict";
import { selectChecks, compareRevisions } from "./select-checks.mjs";

test("documentation and selector tests do not publish", () => {
  const plan = selectChecks(["README.md", "scripts/select-checks.test.mjs"]);
  assert.equal(plan.deploy, false);
  assert.equal(plan.build, false);
});

test("unknown paths and unavailable revisions require full coverage", () => {
  for (const plan of [
    selectChecks(["README.md", "unknown"]),
    compareRevisions(""),
  ]) {
    assert.ok(plan.deploy && plan.build);
  }
});

test("quest tests need a build, while the question table is published content", () => {
  const tests = ["scripts/build-site.test.mjs"];
  assert.ok(selectChecks(tests).build && !selectChecks(tests).deploy);
  for (const file of [
    "questions.md",
    "assets/final-photo.jpg",
    "script.js",
    "scripts/build-site.mjs",
  ]) {
    assert.ok(selectChecks([...tests, file]).deploy);
  }
});
