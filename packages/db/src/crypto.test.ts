import assert from "node:assert/strict";
import test from "node:test";
import { hashSecret, verifySecret } from "./crypto.js";

test("scrypt secret hashes verify and reject incorrect values", async () => {
  const hash = await hashSecret("CorrectHorseBatteryStaple!42");
  assert.match(hash, /^scrypt-v1\$/);
  assert.equal(await verifySecret(hash, "CorrectHorseBatteryStaple!42"), true);
  assert.equal(await verifySecret(hash, "wrong-value"), false);
});
