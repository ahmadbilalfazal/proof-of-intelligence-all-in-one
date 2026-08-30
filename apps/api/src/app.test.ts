import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
process.env.NODE_ENV = "test";
process.env.DATABASE_URL ||= "postgresql://poi:poi@localhost:5432/poi";
process.env.REDIS_URL ||= "redis://localhost:6379";
process.env.JWT_ACCESS_SECRET ||= "test-access-secret-at-least-32-characters";
process.env.JWT_REFRESH_SECRET ||= "test-refresh-secret-at-least-32-characters";
process.env.COOKIE_SECRET ||= "test-cookie-secret";
const { app } = await import("./app.js");

test("API exposes health endpoint", async () => {
  const response = await request(app).get("/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
});
