import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import mongoose from "mongoose";
import { app } from "../app.js";
import { HealthEntry, HealthGoal } from "../models/health.model.js";

test("Health Monitoring validates entries and isolates every operation by account", async (t) => {
  process.env.ACCESS_TOKEN_SECRET = randomUUID();
  process.env.REFRESH_TOKEN_SECRET = randomUUID();
  process.env.ACCESS_TOKEN_EXPIRY = "1h";
  process.env.REFRESH_TOKEN_EXPIRY = "1h";

  await mongoose.connect(process.env.HEALTH_TEST_MONGODB_URI || "mongodb://127.0.0.1:27017", {
    dbName: `health_test_${randomUUID().replaceAll("-", "")}`,
    serverSelectionTimeoutMS: 5000,
  });
  t.after(async () => {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await Promise.all([HealthEntry.init(), HealthGoal.init()]);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  async function request(path, { method = "GET", token, body, status = 200 } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { "Content-Type": "application/json" }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    const content = await response.text();
    assert.equal(response.status, status, `${method} ${path}: ${response.status}`);
    if (path.startsWith("/health")) assert.equal(response.headers.get("cache-control"), "private, no-store");
    return content ? JSON.parse(content).data : null;
  }

  const account = async () => request("/users/guest-login", { method: "POST" });
  const [alice, bob] = await Promise.all([account(), account()]);
  const a = { token: alice.accessToken };
  const b = { token: bob.accessToken };
  const date = "2025-01-03";
  const checkIn = { kind: "check-in", date, values: { steps: 4000, sleep: 7.25, notes: "After a walk" } };
  const vital = {
    kind: "vitals",
    recordedAt: date + "T07:10+05:30",
    values: { systolic: 119, diastolic: 77, glucose: 95, glucoseContext: "fasting" },
  };

  await t.test("rejects anonymous, invalid and client-owned entries", async () => {
    await request("/health/overview?date=" + date, { status: 401 });
    await request("/health/entries", { method: "POST", body: checkIn, status: 401 });
    await request("/health/entries", { ...a, method: "POST", body: { ...checkIn, user: bob.user._id }, status: 400 });
    for (const body of [
      { ...checkIn, date: "2025-02-30" },
      { ...checkIn, values: { steps: -10 } },
      { ...checkIn, values: { sleep: "8" } },
      { ...vital, values: { systolic: 119 } },
      { ...vital, values: { pulse: 74, glucoseContext: "fasting" } },
      { ...vital, recordedAt: date + "T08:10+24:00" },
    ]) {
      await request("/health/entries", { ...a, method: "POST", body, status: 400 });
    }
  });

  let entry;
  let reading;
  await t.test("stores one check-in per user per date and preserves timestamp and units", async () => {
    const create = () => fetch(base + "/health/entries", {
      method: "POST",
      headers: { Authorization: "Bearer " + a.token, "Content-Type": "application/json" },
      body: JSON.stringify(checkIn),
    });
    const responses = await Promise.all([create(), create()]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
    entry = (await responses.find(({ status }) => status === 201).json()).data;
    await request("/health/entries", { ...b, method: "POST", body: { ...checkIn, values: { steps: 123 } }, status: 201 });
    reading = await request("/health/entries", { ...a, method: "POST", body: vital, status: 201 });
    assert.equal(reading.recordedAt, date + "T01:40:00.000Z");
    assert.equal(reading.offsetMinutes, 330);
    assert.equal(reading.units.glucose, "mg/dL");
    assert.equal(reading.units.systolic, "mmHg");
    assert.equal(reading.user, undefined);
  });

  await t.test("isolates direct reads, updates, deletes, filtered history, trends, and goals", async () => {
    const entryPath = "/health/entries/" + entry._id;
    await request(entryPath, { ...b, status: 404 });
    await request(entryPath, { ...b, method: "PUT", body: checkIn, status: 404 });
    await request(entryPath, { ...b, method: "DELETE", status: 404 });
    await request(entryPath, { ...a, method: "PUT", body: { ...checkIn, user: bob.user._id }, status: 400 });
    await request("/health/goals", { ...b, method: "PUT", body: { steps: 500, user: alice.user._id }, status: 400 });
    await request("/health/goals", { ...a, method: "PUT", body: { sleep: 8, steps: 8000 } });
    await request("/health/goals", { ...b, method: "PUT", body: { steps: 500 } });

    const aliceOverview = await request("/health/overview?date=" + date, a);
    assert.equal(aliceOverview.checkIn._id, entry._id);
    assert.equal(aliceOverview.vitalsCount, 1);
    assert.equal(aliceOverview.latest.find(({ values }) => values.glucose !== undefined).values.glucoseContext, "fasting");
    assert.deepEqual(aliceOverview.goals, { sleep: 8, steps: 8000 });
    const bobOverview = await request("/health/overview?date=" + date, b);
    assert.equal(bobOverview.checkIn.values.steps, 123);
    assert.deepEqual(bobOverview.latest, []);
    assert.deepEqual(bobOverview.goals, { steps: 500 });

    const listed = await request(`/health/entries?from=${date}&to=${date}`, b);
    assert.equal(listed.entries.length, 1);
    assert.equal(listed.entries[0].values.steps, 123);
    assert.deepEqual((await request(`/health/entries?from=2025-01-04`, b)).entries, []);
    for (const days of [7, 30]) {
      const trend = await request(`/health/trends?date=${date}&days=${days}&metric=steps`, b);
      assert.deepEqual(trend.points, [{ date, value: 123 }]);
    }
  });

  await t.test("supports editing, clearing optional fields and deleting owned data", async () => {
    const entryPath = "/health/entries/" + entry._id;
    const changed = await request(entryPath, { ...a, method: "PUT", body: { ...checkIn, values: { water: 0 } } });
    assert.deepEqual(changed.values, { water: 0 });
    await request("/health/entries/" + reading._id, {
      ...a, method: "PUT", body: { ...vital, values: { glucose: 102, glucoseContext: "after-meal" } },
    });
    const overview = await request("/health/overview?date=" + date, a);
    assert.equal(overview.latest[0].values.glucoseContext, "after-meal");
    assert.equal(overview.latest[0].values.systolic, undefined);
    await request("/health/goals", { ...a, method: "PUT", body: {} });
    assert.deepEqual((await request("/health/overview?date=" + date, a)).goals, {});
    await request(entryPath, { ...a, method: "DELETE", status: 204 });
    await request(entryPath, { ...a, status: 404 });
    assert.equal((await request("/health/overview?date=" + date, b)).checkIn.values.steps, 123);
  });
});
