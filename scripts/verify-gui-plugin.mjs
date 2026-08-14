// Verify a plugin is loaded and ACTIVE in the running dsh web GUI.
// Queries the typert-backed Loader inventory (pluginInventory/list) over the
// /api RPC channel. Exit 0 when the plugin is enabled+active, 1 otherwise.
// Usage: node scripts/verify-gui-plugin.mjs [search] [baseUrl]
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const pkg = require(join(here, "..", "packages", "tool-hello", "package.json"));
const search = process.argv[2] ?? (pkg?.name ?? "@neo-dsh/tool-hello");
const base = process.argv[3] ?? "http://127.0.0.1:3080";
const method = "pluginInventory/list";

const res = await fetch(`${base}/api/${method}`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ type: "client-request", rpcId: "verify-inventory", method, payload: { args: {} } }),
});
if (!res.ok) throw new Error(`inventory endpoint HTTP ${res.status}`);
const parsed = await res.json();
const inner = parsed.result ?? parsed;
if (!inner?.ok) throw new Error(`inventory failed: ${JSON.stringify(inner?.error)}`);

const entries = inner.value?.entries ?? [];
const matches = entries.filter((e) => `${e.entryId} ${e.moduleName}`.toLowerCase().includes(search.toLowerCase()));

if (matches.length === 0) {
  console.error(`NOT-FOUND: no loader entry matches "${search}" (${entries.length} entries total)`);
  process.exit(1);
}
for (const m of matches) {
  const active = m.enabled && m.fiberPhase === "active";
  console.log(`${active ? "OK " : "WARN"} entryId=${m.entryId} moduleName=${m.moduleName} enabled=${m.enabled} fiberPhase=${m.fiberPhase}`);
  if (!active) process.exitCode = 1;
}
console.log(matches.every((m) => m.enabled && m.fiberPhase === "active") ? "GUI-LOADED" : "NOT-ACTIVE");
