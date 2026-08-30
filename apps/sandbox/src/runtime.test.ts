import test from "node:test";
import assert from "node:assert/strict";
import { safeWorkspacePath } from "./runtime.js";

test("safeWorkspacePath allows nested files", () => {
  assert.equal(safeWorkspacePath("/tmp/job", "src/main.ts"), "/tmp/job/src/main.ts");
});

test("safeWorkspacePath rejects traversal", () => {
  assert.throws(() => safeWorkspacePath("/tmp/job", "../../etc/passwd"));
});
