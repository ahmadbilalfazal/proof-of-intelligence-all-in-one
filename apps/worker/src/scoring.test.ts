import test from "node:test";
import assert from "node:assert/strict";
import { deterministicReport } from "./scoring.js";

test("evidence scoring rewards observable reasoning", () => {
  const report = deterministicReport([
    { type: "CHAT", payload: { text: "Because this constraint changes the trade-off, I will verify the alternative." }, createdAt: new Date() },
    { type: "CODE_UPDATE", payload: {}, createdAt: new Date() },
    { type: "WHITEBOARD", payload: {}, createdAt: new Date() },
  ], null);
  assert.ok(report.metrics.logicalThinking > 45);
  assert.ok(report.confidence >= 55);
});
