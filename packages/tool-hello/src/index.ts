import z from "@deepseek-ai/schemastery";
import { defineTool } from "@deepseek-ai/dsh-tools";
import type { Context } from "@deepseek-ai/cordis";

/**
 * @neo-dsh/tool-hello — example DSH tool plugin.
 *
 * A Cordis plugin loaded by the DSH loader via the "loader injection
 * metadata" shape: named exports `name`, `inject`, `Config`, `apply`.
 * Do NOT add a `default` export here — the loader's `unwrapExports` would
 * unwrap it and lose the plugin-object shape.
 */

/** Plugin identity used by the loader for diagnostics. */
export const name = "tool-hello";

/** Services this plugin requires to exist before it activates. */
export const inject = ["tools"];

/** Deployment config, validated through schemastery by the loader. */
export const Config = z.object({
  /** The word used to greet. Set via the plugin row's `config` in the patch. */
  greeting: z.string().default("Hello"),
});

/** Validated config type (schemastery output type). */
export type Config = Schemastery.TypeT<typeof Config>;

/** Register the `neo_hello` model-facing tool on the shared tool registry. */
export function apply(ctx: Context, config: Config): void {
  ctx.tools.register(
    defineTool({
      name: "neo_hello",
      description:
        "Greet someone. A friendly example that shows how a DSH tool plugin is structured: typed parameters, canonical JSON output, and UI card presentation.",
      parameters: {
        name: {
          type: "string",
          required: true,
          description: "Who to greet (a person or role).",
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
        render: (_args, value) => [{ type: "text", text: value.message }],
      },
      isConcurrencySafe: () => true,
      async execute(args) {
        return { message: `${config.greeting}, ${args.name}!` };
      },
      presentCall: (args) => ({
        card: "generic",
        title: "Greet",
        kind: "other",
        rawInput: args,
      }),
      presentResult: (_args, result) => ({
        card: "generic",
        title: "Greeted",
        content: result.content,
      }),
    }),
  );
}
