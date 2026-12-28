import { makeServer } from "./web-server.mjs";
import { PGlite } from "../../.apcc-state/metrics/node_modules/@electric-sql/pglite/dist/index.js";
import { readFileSync } from "node:fs";
import { randomUUID, scryptSync } from "node:crypto";
import { strict as assert } from "node:assert";
import { chromium, webkit } from "@playwright/test";
const db = new PGlite();
const ddl = readFileSync(new URL('./hub.sql',import.meta.url),'utf8');
await db.exec(ddl);
await db.exec(ddl);
await db.exec(`CREATE ROLE site;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO site;
GRANT SELECT,INSERT,UPDATE ON hub_peak,hub_actions,hub_visitors TO site;
GRANT SELECT,INSERT ON hub_daily,hub_feedback TO site;
GRANT SELECT,INSERT,DELETE ON hub_sessions TO site;
SET ROLE site;`);
await assert.rejects(db.exec('CREATE TABLE public.invalid_test(n int)'),e=>e.code==='42501');
console.log('PASS restricted SQL role');
const query = async (sql, args = []) => {
  try {
    return (await db.query(sql, args)).rows;
  } catch (e) {
    console.error(e.message);
    throw e;
  }
};
const origin = "http://127.0.0.1:49369",
  password = randomUUID(),
  verifier = "test:" + scryptSync(password, "test", 32).toString("hex");
const options = {
  origin,
  query,
  verifier,
  home: readFileSync("../../.apcc-state/metrics/index.html", "utf8"),
  owner: readFileSync("owner.html", "utf8"),
  names: { 43160185501110: "R語言" },
};
let srv = makeServer(options);
await new Promise((r) => srv.listen(49369, "127.0.0.1", r));
const post = (path, data, token = "", site = origin) =>
  fetch(origin + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: site,
      "x-owner-session": token,
    },
    body: JSON.stringify(data),
  });
const stats = async (token) => (await post("/stats", {}, token)).json();
try {
  assert.equal((await post("/stats", {})).status, 401);
  assert.equal(
    (await post("/stats", {}, "", "https://invalid.example")).status,
    403,
  );
  assert.equal(
    (await post("/login", { username: "owner", password: "wrong" })).status,
    401,
  );
  assert.equal(
    (await post("/login", { username: "admin", password })).status,
    401,
  );
  const { token } = await (
    await post("/login", { username: "owner", password })
  ).json();
  assert(token);
  const ticket = randomUUID(),
    item = { ticket, text: "<b>驗收</b>", stars: 4, kind: "使用心得" };
  for (let i = 0; i < 2; i++)
    assert.equal((await post("/feedback", item)).status, 201);
  assert.equal(
    (await post("/feedback", { ...item, text: "bad@example.com" })).status,
    400,
  );
  assert.equal((await post("/feedback", { ...item, stars: 6 })).status, 400);
  const event = {
    id: randomUUID(),
    action: "auto",
    device: "mobile",
    course: "",
  };
  for (let i = 0; i < 2; i++)
    assert.equal((await post("/pulse", event)).status, 200);
  let data = await stats(token);
  assert.equal(+data.counts.total, 1);
  assert.equal(+data.counts.feedback, 1);
  assert.equal(+data.features[0].n, 2);
  await query("UPDATE hub_visitors SET last_seen=now()-interval '61 seconds'");
  assert.equal(+(await stats(token)).counts.online, 0);
  await post("/logout", {}, token);
  assert.equal((await post("/stats", {}, token)).status, 401);
  console.log(
    "PASS origin, private stats, login, logout, validation, deduplication, 60s expiry",
  );
  for (const [engine, width] of [
    [chromium, 1366],
    [webkit, 390],
  ]) {
    const browser = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const p = await browser.newPage({ viewport: { width, height: 840 } });
      p.setDefaultTimeout(6000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      let pulses = 0;
      p.on("request", (r) => {
        if (r.url().endsWith("/pulse")) pulses++;
      });
      await p.goto(origin);
      await p.waitForSelector("#cards article");
      assert.equal(pulses, 0);
      await p.click("#allowStats");
      await p.click("#giveFeedback");
      await p.selectOption("#stars", "5");
      await p.fill("#comment", "手機測試");
      await p.click("#sendFeedback");
      await p.getByText(/已送達網站擁有者/).waitFor();
      assert(pulses > 0);
      await p.goto(origin + "/owner");
      await p.fill("#user", "owner");
      await p.fill("#pass", password);
      await p.click("#login button");
      await p.waitForSelector("#chart svg");
      assert((await p.innerText("#feedback")).includes("<b>驗收</b>"));
      assert.equal(await p.locator("#feedback p b").count(), 0);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.click("#exit");
      assert.equal(await p.innerText("#feedback"), "");
      assert.deepEqual(errors, []);
      console.log(
        "PASS consent, feedback, login, chart, content escaping, logout",
        width,
      );
    } finally {
      await browser.close();
    }
  }
  for (const n of [10, 30, 50, 100, 200]) {
    const start = performance.now();
    const times = await Promise.all(
      Array.from({ length: n }, async () => {
        const t = performance.now();
        const r = await fetch(origin);
        assert.equal(
          (await r.arrayBuffer()).byteLength,
          Buffer.byteLength(options.home),
        );
        const answer = await post("/pulse", { ...event, id: randomUUID() });
        assert.equal(answer.status, 200);
        await answer.text();
        return performance.now() - t;
      }),
    );
    console.log(
      n,
      "concurrent HTTP clients, page + pulse, 0 failures, elapsed ms",
      Math.round(performance.now() - start),
      "p95 ms",
      Math.round(times.sort((a, b) => a - b)[Math.ceil(0.95 * n) - 1]),
    );
  }
} finally {
  srv.close();
  await db.close();
}
