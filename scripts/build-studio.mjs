import { build } from "esbuild";
import path from "node:path";
import { copyFile } from "node:fs/promises";

export async function buildStudio(dir) {
  await build({
    entryPoints: ["scripts/studio.jsx"],
    bundle: true,
    banner: { js: 'globalThis.__env__ = { CHECKPOINT_DISABLE: "1" };' },
    minify: true,
    outfile: path.join(dir, "studio.js"),
    external: ["fs", "path", "crypto", "node:*"],
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await copyFile(
    "node_modules/sql.js/dist/sql-wasm.wasm",
    path.join(dir, "studio.wasm"),
  );
}
