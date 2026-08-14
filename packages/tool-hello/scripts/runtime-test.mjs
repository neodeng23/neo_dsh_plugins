// Runtime test: mount the real dsh-tools registry, apply the plugin, and verify
// the `neo_hello` tool is registered and executes. Runs standalone (no GUI).
import { Context } from "@deepseek-ai/cordis";
import { ToolRuntime } from "@deepseek-ai/dsh-tools";
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const pluginMod = await import(pathToFileURL(join(here, "..", "lib", "index.js")));

const ctx = new Context();
// ToolRuntime (dsh-tools) requires ctx.systemPrompt; stub it for this standalone test.
ctx.provide("systemPrompt", {
  tools() {},
  section() {
    return () => {};
  },
});
await ctx.plugin(ToolRuntime);

try {
  // apply() must not throw with the `tools` service present.
  pluginMod.apply(ctx, pluginMod.Config({ greeting: "Hey" }));

  const def = ctx.tools.get("neo_hello");
  if (!def) throw new Error("neo_hello is not registered on ctx.tools");

  // Execute through the definition with a minimal ToolRunContext stub.
  const value = await def.execute({ name: "World" }, {
    signal: new AbortController().signal,
    deferContext() {},
    concludeTurn() {},
  });

  console.log("neo_hello.execute({name:'World'}) ->", JSON.stringify(value));
  if (value.message !== "Hey, World!") throw new Error(`unexpected result: ${JSON.stringify(value)}`);
  console.log("RUNTIME-OK");
} finally {
  // Nothing to dispose: process exit handles cleanup.
}
