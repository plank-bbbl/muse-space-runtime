// @hatch/space-sdk/build — community compatibility implementation.
//
// Space source builds its client with:
//
//   // client/build.mjs
//   import { buildClient } from "@hatch/space-sdk/build";
//   await buildClient();
//
// run from the space root. This bundles client/index.html (Bun HTML
// entrypoint) into client/dist with production React, Tailwind CSS v4
// processing, and the fields-macro shim described in ./fields.ts.

import { join } from "node:path";
import tailwind from "bun-plugin-tailwind";

export interface BuildClientOptions {
  /** Space root directory. Defaults to process.cwd(). */
  root?: string;
  /** HTML entrypoint relative to root. Default "client/index.html". */
  entry?: string;
  /** Output directory relative to root. Default "client/dist". */
  outdir?: string;
  minify?: boolean;
}

const LOADER_BY_EXT: Record<string, "ts" | "tsx" | "js" | "jsx"> = {
  ".ts": "ts",
  ".tsx": "tsx",
  ".js": "js",
  ".jsx": "jsx",
  ".mjs": "js",
};

// Rewrites `import ... from "@hatch/space-sdk/fields" with { type: "macro" }`
// to a plain runtime import of this package's Proxy implementation.
const fieldsMacroShim: Bun.BunPlugin = {
  name: "space-fields-macro-shim",
  setup(build) {
    build.onLoad({ filter: /\.[tj]sx?$/ }, async (args) => {
      const text = await Bun.file(args.path).text();
      if (!text.includes('"macro"')) return undefined;
      const ext = args.path.slice(args.path.lastIndexOf("."));
      return {
        contents: text.replace(/\s+with\s*\{\s*type:\s*"macro"\s*\}/g, ""),
        loader: LOADER_BY_EXT[ext] ?? "ts",
      };
    });
  },
};

export async function buildClient(options: BuildClientOptions = {}): Promise<void> {
  const root = options.root ?? process.cwd();
  const entry = join(root, options.entry ?? "client/index.html");
  const outdir = join(root, options.outdir ?? "client/dist");
  const result = await Bun.build({
    entrypoints: [entry],
    outdir,
    minify: options.minify ?? true,
    target: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [fieldsMacroShim, tailwind],
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error("buildClient failed");
  }
  for (const output of result.outputs) {
    console.log(`  ${output.path.replace(root + "/", "")}  ${(output.size / 1024).toFixed(1)} KB`);
  }
}
