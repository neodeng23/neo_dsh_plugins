#!/usr/bin/env node
/**
 * Scaffold a new DSH tool plugin package from a minimal, buildable template.
 *
 * Usage:
 *   node scripts/new-plugin.mjs <slug> [--tool <toolName>]
 *
 *   slug      kebab-case package name, e.g. `my-tool` -> `@neo-dsh/my-tool`
 *   --tool    model-facing tool name (default: snake_case of slug, e.g. `my_tool`)
 *
 * After scaffolding, run:
 *   pnpm install                          # link the new workspace package
 *   pnpm --filter @neo-dsh/<slug> build   # compile to lib/
 *   pnpm --filter @neo-dsh/<slug> test    # standalone runtime test
 * Then wire it into a profile (see docs/plugin-development.md §4).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

function fail(message) {
  console.error(`new-plugin: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const toolFlagIndex = args.indexOf("--tool");
let toolName;
if (toolFlagIndex >= 0) {
  toolName = args[toolFlagIndex + 1];
  args.splice(toolFlagIndex, 2);
}
const slug = args[0];
if (!slug) fail("missing slug (usage: node scripts/new-plugin.mjs <slug> [--tool <toolName>])");
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail(`invalid slug "${slug}" (expected kebab-case, e.g. my-tool)`);
toolName = toolName ?? slug.replace(/-/g, "_");
if (!/^[a-z][a-z0-9_]*$/.test(toolName)) fail(`invalid tool name "${toolName}" (expected snake_case, e.g. my_tool)`);

const pkgName = `@neo-dsh/${slug}`;
const dir = join(root, "packages", slug);
const { existsSync } = await import("node:fs");
if (existsSync(dir)) fail(`package directory already exists: ${dir}`);

mkdirSync(join(dir, "src"), { recursive: true });
mkdirSync(join(dir, "scripts"), { recursive: true });

const packageJson = `{
  "name": "${pkgName}",
  "version": "0.1.0",
  "description": "DSH tool plugin: registers a model-facing \`${toolName}\` tool",
  "type": "module",
  "main": "lib/index.js",
  "types": "lib/index.d.ts",
  "exports": {
    ".": {
      "types": "./lib/index.d.ts",
      "default": "./lib/index.js"
    },
    "./src/*": "./src/*",
    "./package.json": "./package.json"
  },
  "files": [
    "lib"
  ],
  "license": "MIT",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "node scripts/runtime-test.mjs",
    "clean": "node -e \\"require('node:fs').rmSync('lib',{recursive:true,force:true})\\""
  },
  "dependencies": {
    "@deepseek-ai/dsh-tools": "^0.1.0-rc.6",
    "@deepseek-ai/schemastery": "^3.18.1"
  },
  "peerDependencies": {
    "@deepseek-ai/cordis": "^4.0.1"
  },
  "devDependencies": {
    "@deepseek-ai/cordis": "^4.0.1",
    "@deepseek-ai/dsh-llm": "^0.1.0-rc.6",
    "typescript": "^5.6.0"
  }
}
`;

const tsconfig = `{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "lib"
  },
  "include": ["src"]
}
`;

const indexTs = `import z from "@deepseek-ai/schemastery";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { Context } from "@deepseek-ai/cordis";

/**
 * ${pkgName} — scaffolded DSH tool plugin.
 *
 * A Cordis plugin loaded by the DSH loader via the "loader injection
 * metadata" shape: named exports \`name\`, \`inject\`, \`Config\`, \`apply\`.
 * Do NOT add a \`default\` export here — the loader's \`unwrapExports\` would
 * unwrap it and lose the plugin-object shape.
 *
 * Edit the tool's \`name\`/\`description\`/\`parameters\`/\`execute\` to implement
 * your tool, and extend \`Config\` with any deployment settings.
 */

/** Plugin identity used by the loader for diagnostics. */
export const name = "${slug}";

/** Services this plugin requires to exist before it activates. */
export const inject = ["tools"];

/** Deployment config, validated through schemastery by the loader. */
export const Config = z.object({
  /** Prefix prepended to the model-facing result. Edit or remove. */
  prefix: z.string().default("Result"),
});

/** Validated config type (schemastery output type). */
export type Config = Schemastery.TypeT<typeof Config>;

/** Register the \`${toolName}\` model-facing tool on the shared tool registry. */
export function apply(ctx: Context, config: Config): void {
  ctx.tools.register(
    defineTool({
      name: "${toolName}",
      description: "TODO: describe what this tool does for the model.",
      parameters: {
        message: {
          type: "string",
          required: true,
          description: "Input to echo back.",
        },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            message: { type: "string", required: true },
          },
        },
        render: (_args, value) => [
          { type: "text", text: \`\${config.prefix}: \${value.message}\` },
        ],
      },
      isConcurrencySafe: () => true,
      async execute(args) {
        return { message: args.message };
      },
      presentCall: (args) => ({
        card: "generic",
        title: "${toolName}",
        kind: "other",
        rawInput: args,
      }),
      presentResult: (_args, result) => ({
        card: "generic",
        content: result.content,
      }),
    }),
  );
}
`;

const runtimeTest = `// Standalone runtime test: mount the real dsh-tools registry, apply the
// plugin, and verify the \`${toolName}\` tool is registered and executes.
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
  pluginMod.apply(ctx, pluginMod.Config({ prefix: "Got" }));
  const def = ctx.tools.get("${toolName}");
  if (!def) throw new Error("${toolName} is not registered on ctx.tools");
  const value = await def.execute({ message: "hello" }, {
    signal: new AbortController().signal,
    deferContext() {},
    concludeTurn() {},
  });
  console.log("${toolName}.execute({message:'hello'}) ->", JSON.stringify(value));
  if (value.message !== "hello") throw new Error(\`unexpected result: \${JSON.stringify(value)}\`);
  console.log("RUNTIME-OK");
} finally {
  // Nothing to dispose: process exit handles cleanup.
}
`;

const readme = `# ${pkgName}

DSH tool plugin scaffolding, generated by \`node scripts/new-plugin.mjs\`.

Registers the model-facing \`${toolName}\` tool.

## Build & test

\`\`\`sh
pnpm install
pnpm --filter ${pkgName} build
pnpm --filter ${pkgName} test
\`\`\`

## Enable in a dsh profile

Install the package into the profile, then add a loader row to the profile's
\`cordis.patch.yml\`:

\`\`\`yaml
- insert:
    - id: ${slug}
      name: '${pkgName}'
      config:
        prefix: Result
\`\`\`

See [docs/plugin-development.md](../../docs/plugin-development.md).
`;

writeFileSync(join(dir, "package.json"), packageJson);
writeFileSync(join(dir, "tsconfig.json"), tsconfig);
writeFileSync(join(dir, "src", "index.ts"), indexTs);
writeFileSync(join(dir, "scripts", "runtime-test.mjs"), runtimeTest);
writeFileSync(join(dir, "README.md"), readme);

console.log(`Created ${dir}`);
console.log("");
console.log("Next steps:");
console.log(`  pnpm install                            # link the new workspace package`);
console.log(`  pnpm --filter ${pkgName} build           # compile to lib/`);
console.log(`  pnpm --filter ${pkgName} test            # standalone runtime test`);
console.log("  # wire into a profile: see docs/plugin-development.md §4 (junction + cordis.patch.yml)");
