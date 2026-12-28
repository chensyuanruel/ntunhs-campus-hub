// Small no-write smoke probes only. Never increase concurrency against the public service.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const digest = (b) => createHash("sha256").update(b).digest("hex");
const expected = digest(await readFile(process.argv[2]));
for (const n of [5, 10, 20]) {
  const results = await Promise.all(
    Array.from({ length: n }, async () => {
      const start = performance.now();
      const response = await fetch("https://ntunhs-campus-hub.ai.studio/", {
        signal: AbortSignal.timeout(12000),
        redirect: "error",
      });
      if (
        !response.ok ||
        digest(Buffer.from(await response.arrayBuffer())) !== expected
      )
        throw Error("Unexpected deployed version or error");
      return Math.round(performance.now() - start);
    }),
  );
  console.log(
    n,
    "concurrent verified HTTPS homepage requests, p95 ms",
    results.sort((a, b) => a - b)[Math.ceil(0.95 * n) - 1],
  );
}
