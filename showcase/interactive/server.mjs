// Run build-server.mjs to bundle the private release outside git. Never embed a password.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import pg from "pg";
import { makeServer } from "./web-server.mjs";

const {
  SQL_HOST: host,
  SQL_USER: user,
  SQL_PASSWORD: password,
  SQL_DB_NAME: database,
} = process.env;
let pool;
async function query(text, params = []) {
  if (!host || !user || !password || !database)
    throw Error("Database unavailable");
  if (!pool) {
    pool = new pg.Pool({
      host,
      user,
      password,
      database,
      ssl: false,
      max: 6,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
      statement_timeout: 10000,
    });
    pool.on("error", () => console.warn("Idle database connection closed"));
  }
  return (await pool.query(text, params)).rows;
}
makeServer({
  origin: "https://ntunhs-campus-hub.ai.studio",
  home: readFileSync(new URL("./index.html", import.meta.url), "utf8"),
  owner: OWNER_PAGE,
  verifier: OWNER_VERIFIER,
  names: JSON.parse(
    gunzipSync(Buffer.from(COURSE_NAMES, "base64")).toString("utf8"),
  ),
  query,
}).listen(Number(process.env.PORT || 3000), process.env.HOST || "0.0.0.0");
