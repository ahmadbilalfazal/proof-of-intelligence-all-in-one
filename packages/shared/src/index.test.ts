import test from "node:test";
import assert from "node:assert/strict";
import { registerSchema, roomEventSchema } from "./index.js";

test("registerSchema rejects weak passwords", () => {
  assert.equal(registerSchema.safeParse({ name: "Test", email: "a@b.com", password: "password" }).success, false);
});

test("roomEventSchema rejects oversized payloads", () => {
  assert.equal(roomEventSchema.safeParse({ operationId: crypto.randomUUID(), type: "CHAT", payload: { body: "x".repeat(100_001) } }).success, false);
});
