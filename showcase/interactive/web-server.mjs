import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { metrics } from "./metrics.mjs";
export function makeServer(options) {
  const api = metrics(options);
  const pages = new Map();
  for (const [path, html] of [
    ["/", options.home],
    ["/owner", options.owner],
  ]) {
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const hash = createHash("sha256").update(script).digest("base64");
    pages.set(path, {
      html,
      policy:
        "default-src 'none'; script-src 'sha256-" +
        hash +
        "'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'" +
        (path === "/owner" ? "; frame-ancestors 'none'" : ""),
    });
  }
  return createServer((req, res) => {
    const path = req.url.split("?")[0];
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "POST") return api(req, res, path);
    const page = pages.get(path === "/index.html" ? "/" : path);
    if (!page || !["GET", "HEAD"].includes(req.method)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": page.policy,
    });
    res.end(page.html);
  });
}
