import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
const folder = process.argv[2];
if (!folder) throw Error("Specify a private release directory");
const here = fileURLToPath(new URL(".", import.meta.url));
const verifier = (await readFile(join(folder, "verifier"), "utf8")).trim();
if (!/^[0-9a-f]{48}:[0-9a-f]{64}$/.test(verifier))
  throw Error("Invalid verifier");
const names = {};
for (const path of [
  "../dist/courses.json",
  "../../data/public-courses/1152.json",
]) {
  for (const c of JSON.parse(await readFile(join(here, path), "utf8")).courses)
    names[c.code] = c.name;
}
const owner = await readFile(join(here, "owner.html"), "utf8");
const result = await build({
  entryPoints: [join(here, "server.mjs")],
  write: false,
  format: "esm",
  bundle: true,
  platform: "node",
  target: "node20",
  packages: "external",
  minify: true,
  define: {
    OWNER_VERIFIER: JSON.stringify(verifier),
    OWNER_PAGE: JSON.stringify(owner),
    COURSE_NAMES: JSON.stringify(
      gzipSync(JSON.stringify(names)).toString("base64"),
    ),
  },
});
await writeFile(resolve(folder, "server.mjs"), result.outputFiles[0].contents, {
  mode: 0o600,
});
