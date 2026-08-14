// Smoke test: import a built plugin package and verify the loader shape.
// Usage: node scripts/smoke-plugin.mjs [path-to-plugin-package]
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const pkg = require(join(pkgDir, "package.json"));
// Import the built entry directly; the plugin's own imports resolve from its
// package-local node_modules.
const mod = await import(pathToFileURL(join(pkgDir, "lib/index.js")));

const failures = [];
if (typeof mod.name !== "string") failures.push(`missing/invalid export: name (got ${typeof mod.name})`);
if (!Array.isArray(mod.inject)) failures.push(`missing/invalid export: inject (got ${typeof mod.inject})`);
if (typeof mod.Config !== "function") failures.push(`missing/invalid export: Config (got ${typeof mod.Config})`);
if (typeof mod.apply !== "function") failures.push(`missing/invalid export: apply (got ${typeof mod.apply})`);
if (typeof mod.default !== "undefined") failures.push("unexpected default export (loader would unwrap it)");
if (!mod.inject?.includes("tools")) failures.push("inject should include 'tools'");

// schemastery schemas are callable directly (no .parse).
let parsed;
try {
  parsed = mod.Config({ greeting: "Hey" });
} catch (error) {
  failures.push(`Config({greeting:'Hey'}) threw: ${error.message}`);
}
if (parsed?.greeting !== "Hey") failures.push(`Config parse produced unexpected output: ${JSON.stringify(parsed)}`);

if (failures.length) {
  console.error("FAILED\n" + failures.join("\n"));
  process.exit(1);
}

console.log("exports ok:", Object.keys(mod).join(", "));
console.log("Config({greeting:'Hey'}) ->", JSON.stringify(parsed));
console.log("PASS");
