// Verify the plugin resolves through the profile's node_modules junction.
// Run with cwd = the profile dir (e.g. C:\Users\86349\.dsh\profiles\web).
import { pathToFileURL } from "node:url";
import { join } from "node:path";

const base = process.cwd();
const entry = join(base, "node_modules", "@neo-dsh", "tool-hello", "lib", "index.js");
const m = await import(pathToFileURL(entry));
console.log("resolved via:", entry);
console.log("exports:", Object.keys(m).join(", "));
console.log("name:", m.name);
console.log("inject:", JSON.stringify(m.inject));
console.log("Config({greeting:'Hey'}):", JSON.stringify(m.Config({ greeting: "Hey" })));
console.log("apply is function:", typeof m.apply === "function");
console.log("RESOLUTION-OK");
