import { createHash, randomBytes, timingSafeEqual, scrypt } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const hash = (x) => createHash("sha256").update(x).digest("hex");
const uuid = (x) =>
  typeof x === "string" &&
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const actions = [
  "pulse",
  "search",
  "ics",
  "auto",
  "simulate",
  "when",
  "browse",
  "plan",
  "guide",
  "books",
  "student",
  "teacher",
];
const today = "(now() at time zone 'Asia/Taipei')::date";
const live = "last_seen > now()-interval '60 seconds'";
const schema = [
  "CREATE TABLE IF NOT EXISTS hub_visitors (v text primary key,last_seen timestamptz not null,device text not null)",
  "CREATE INDEX IF NOT EXISTS hub_last_seen ON hub_visitors(last_seen)",
  "CREATE TABLE IF NOT EXISTS hub_daily (day date,v text,primary key(day,v))",
  "CREATE TABLE IF NOT EXISTS hub_peak (day date primary key,n int not null)",
  "CREATE TABLE IF NOT EXISTS hub_actions (action text,course text,n bigint,primary key(action,course))",
  "CREATE TABLE IF NOT EXISTS hub_feedback (ticket text primary key,stars int,kind text,body text,created timestamptz default now())",
  "CREATE TABLE IF NOT EXISTS hub_sessions (digest text primary key,expires timestamptz,version text)",
];
export function metrics({ query, origin, verifier, names }) {
  let ready;
  async function init() {
    for (const cmd of schema) await query(cmd);
  }
  const limits = new Map();
  function allow(key, max, ms) {
    const now = Date.now();
    let item = limits.get(key);
    if (!item || item.until <= now) {
      item = { n: 0, until: now + ms };
      limits.set(key, item);
    }
    if (limits.size > 10000) limits.delete(limits.keys().next().value);
    return ++item.n <= max;
  }
  return async function api(req, res, path) {
    const reply = (code, payload = {}) => {
      res.writeHead(code, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
      res.end(JSON.stringify(payload));
    };
    if (
      req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["content-type"] !== "application/json"
    )
      return reply(403);
    if (!["/pulse", "/feedback", "/login", "/stats", "/logout"].includes(path))
      return reply(404);
    if (!verifier || !query) return reply(503);
    const remote = hash(
      (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
        .split(",")
        .at(-1)
        .trim(),
    );
    try {
      const chunks = [];
      let length = 0;
      for await (const data of req) {
        length += data.length;
        if (length > 4096) return reply(413);
        chunks.push(data);
      }
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        return reply(400);
      }
      if (!body || typeof body !== "object" || Array.isArray(body))
        return reply(400);
      if (!ready)
        ready = init().catch((e) => {
          ready = null;
          throw e;
        });
      await ready;
      if (path === "/login") {
        if (!allow("login" + remote, 8, 60000) || !allow("login", 30, 60000))
          return reply(429);
        const [salt, check] = verifier.split(":");
        if (
          typeof body.password !== "string" ||
          body.password.length > 128 ||
          !check
        )
          return reply(401);
        const key = await derive(body.password, salt, 32);
        if (
          !timingSafeEqual(key, Buffer.from(check, "hex")) ||
          body.username !== "owner"
        )
          return reply(401);
        const token = randomBytes(32).toString("hex");
        await query(
          "DELETE FROM hub_sessions WHERE expires<=now() OR version<>$1",
          [hash(verifier)],
        );
        await query(
          "INSERT INTO hub_sessions VALUES ($1,now()+interval '30 minutes',$2)",
          [hash(token), hash(verifier)],
        );
        return reply(200, { token });
      }
      if (path === "/stats" || path === "/logout") {
        const token = req.headers["x-owner-session"];
        if (!token || !/^[0-9a-f]{64}$/.test(token)) return reply(401);
        if (path === "/logout") {
          await query("DELETE FROM hub_sessions WHERE digest=$1", [
            hash(token),
          ]);
          return reply(200);
        }
        if (
          !(
            await query(
              "SELECT 1 FROM hub_sessions WHERE digest=$1 AND expires>now() AND version=$2",
              [hash(token), hash(verifier)],
            )
          ).length
        )
          return reply(401);
        const [counts] =
          await query(`SELECT count(*) AS total,count(*) FILTER(WHERE ${live}) AS online,count(*) FILTER(WHERE device='mobile') AS mobile,
 (SELECT count(*) FROM hub_daily WHERE day=${today}) AS today,
 (SELECT coalesce(max(n),0) FROM hub_peak) AS peak,
 (SELECT count(*) FROM hub_feedback) AS feedback,
 (SELECT round(avg(stars),2) FROM hub_feedback) AS rating FROM hub_visitors`);
        const days = await query(
          `SELECT to_char(d.dt,'MM/DD') AS day,count(v.v) AS n FROM generate_series(${today}-13,${today},interval '1 day') d(dt) LEFT JOIN hub_daily v ON v.day=d.dt::date GROUP BY d.dt ORDER BY d.dt`,
        );
        const features = await query(
          "SELECT action,sum(n) AS n FROM hub_actions GROUP BY action ORDER BY sum(n) DESC",
        );
        const courses = await query(
          "SELECT course,n FROM hub_actions WHERE action='search' AND course<>'' ORDER BY n DESC LIMIT 10",
        );
        const offset =
          Number.isSafeInteger(body.offset) &&
          body.offset >= 0 &&
          body.offset <= 1000000
            ? body.offset
            : 0;
        const feedback = await query(
          "SELECT stars,kind,body,to_char(created at time zone 'Asia/Taipei','YYYY-MM-DD HH24:MI') AS posted FROM hub_feedback ORDER BY created DESC,ticket LIMIT 20 OFFSET $1",
          [offset],
        );
        return reply(200, {
          counts,
          days,
          features,
          courses: courses.map((c) => ({ ...c, name: names[c.course] })),
          feedback,
        });
      }
      if (path === "/feedback") {
        const { ticket, stars, text, kind } = body;
        if (
          !uuid(ticket) ||
          !Number.isInteger(stars) ||
          stars < 1 ||
          stars > 5 ||
          !["功能建議", "問題回報", "使用心得"].includes(kind) ||
          typeof text !== "string" ||
          !text.trim() ||
          text.length > 500 ||
          /[@＠]|09[0-9 -]{8,}|[0-9]{8,}|https?:|[\x00-\x08]/i.test(text)
        )
          return reply(400);
        if (!allow("f" + remote, 30, 60000) || !allow("feedback", 150, 60000))
          return reply(429);
        const saved = await query(
          "INSERT INTO hub_feedback(ticket,stars,kind,body) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING ticket",
          [ticket, stars, kind, text.trim()],
        );
        if (
          !saved.length &&
          !(
            await query(
              "SELECT 1 FROM hub_feedback WHERE ticket=$1 AND stars=$2 AND kind=$3 AND body=$4",
              [ticket, stars, kind, text.trim()],
            )
          ).length
        )
          return reply(409);
        return reply(201);
      }
      const { id, device, action, course } = body;
      if (!allow("p" + remote, 1200, 10000)) return reply(429);
      if (
        !uuid(id) ||
        !["mobile", "desktop"].includes(device) ||
        !actions.includes(action) ||
        typeof course !== "string" ||
        (course && (action !== "search" || !Object.hasOwn(names, course)))
      )
        return reply(400);
      if (!allow("v" + id, 45, 60000) || !allow("all", 2000, 10000))
        return reply(429);
      const v = hash(id);
      await query(
        `WITH visit AS (INSERT INTO hub_visitors VALUES($1,now(),$2) ON CONFLICT(v) DO UPDATE SET last_seen=now(),device=excluded.device),
 dayvisit AS (INSERT INTO hub_daily VALUES(${today},$1) ON CONFLICT DO NOTHING)
 INSERT INTO hub_actions SELECT $3::text,$4::text,1 WHERE $3::text<>'pulse' ON CONFLICT(action,course) DO UPDATE SET n=hub_actions.n+1`,
        [v, device, action, course],
      );
      await query(
        `INSERT INTO hub_peak SELECT ${today},count(*) FROM hub_visitors WHERE ${live} ON CONFLICT(day) DO UPDATE SET n=greatest(excluded.n,hub_peak.n)`,
      );
      return reply(200);
    } catch {
      return reply(503);
    }
  };
}
