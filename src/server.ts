// Standalone Space server: static client + action RPC + SQLite.
//
//   import { serveSpace } from "@hatch/space-sdk/server";
//   await serveSpace({ root: "./my-space", port: 3000 });
//
// - Serves <root>/client/dist as static files (SPA fallback to index.html)
// - POST /actions with JSON {action, args} runs the named action from
//   <root>/server/src/actions.ts, validating args against its zod schema
// - ctx.db() is Drizzle over bun:sqlite at <root>/app.db; SQL files in
//   <root>/drizzle/*.sql run once each, in filename order, at startup
// - ctx.invalidateQueries() is a no-op (no platform push channel; the
//   client refetches after its own mutations)

import { Database } from "bun:sqlite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, normalize } from "node:path";
import { drizzle, type BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import type { ActionsModule, Ctx } from "./index";

export interface ServeSpaceOptions {
  /** Space root (contains client/, server/, drizzle/). Default cwd. */
  root?: string;
  port?: number;
  hostname?: string;
  /** SQLite file path. Default <root>/app.db */
  dbPath?: string;
  /** Build the client before serving. Default true. */
  build?: boolean;
}

function runMigrations(sqlite: Database, root: string): void {
  sqlite.run(
    "CREATE TABLE IF NOT EXISTS __muse_space_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)",
  );
  const dir = join(root, "drizzle");
  if (!existsSync(dir)) return;
  const applied = new Set(
    sqlite
      .query("SELECT name FROM __muse_space_migrations")
      .all()
      .map((r) => (r as { name: string }).name),
  );
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(dir, file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    sqlite.transaction(() => {
      for (const stmt of statements) sqlite.run(stmt);
      sqlite.run("INSERT INTO __muse_space_migrations (name, applied_at) VALUES (?, ?)", [
        file,
        Date.now(),
      ]);
    })();
    console.log(`  migration applied: ${file}`);
  }
}

export async function serveSpace(options: ServeSpaceOptions = {}) {
  const root = options.root ?? process.cwd();
  const port = options.port ?? 3000;

  if (options.build ?? true) {
    const { buildClient } = await import("./build");
    console.log("Building client…");
    await buildClient({ root });
  }

  const sqlite = new Database(options.dbPath ?? join(root, "app.db"), { create: true });
  sqlite.run("PRAGMA journal_mode = WAL");
  runMigrations(sqlite, root);
  const db: BunSQLiteDatabase = drizzle(sqlite);

  const actionsPath = join(root, "server/src/actions.ts");
  const mod = (await import(actionsPath)) as { Actions: ActionsModule };
  const actions = mod.Actions;
  if (!actions || typeof actions !== "object") {
    throw new Error(`${actionsPath} does not export an Actions object`);
  }

  const ctx: Ctx = {
    db: () => db as never,
    invalidateQueries: () => {},
  };

  const distDir = join(root, "client/dist");

  async function handleAction(req: Request): Promise<Response> {
    let body: { action?: unknown; args?: unknown };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return Response.json({ ok: false, error: "invalid JSON body" }, { status: 400 });
    }
    const name = typeof body.action === "string" ? body.action : "";
    const def = actions[name];
    if (!def) {
      return Response.json({ ok: false, error: `unknown action: ${name}` }, { status: 404 });
    }
    const parsed = def.request.safeParse(body.args ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return Response.json(
        { ok: false, error: issue?.message ?? "invalid arguments" },
        { status: 400 },
      );
    }
    try {
      const result = await def.handler(ctx, parsed.data);
      return Response.json({ ok: true, result: result ?? null });
    } catch (err) {
      console.error(`action ${name} failed:`, err);
      return Response.json(
        { ok: false, error: err instanceof Error ? err.message : String(err) },
        { status: 500 },
      );
    }
  }

  const server = Bun.serve({
    port,
    hostname: options.hostname ?? "0.0.0.0",
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/actions" && req.method === "POST") {
        return handleAction(req);
      }
      // Static files from client/dist, SPA fallback to index.html.
      const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
      const filePath = join(distDir, rel === "/" ? "index.html" : rel);
      if (filePath.startsWith(distDir)) {
        const file = Bun.file(filePath);
        if (await file.exists()) return new Response(file);
      }
      const index = Bun.file(join(distDir, "index.html"));
      if (await index.exists()) return new Response(index);
      return new Response("client not built", { status: 404 });
    },
  });

  console.log(`Space running at http://localhost:${server.port}  (root: ${root})`);
  console.log(`Actions: ${Object.keys(actions).join(", ")}`);
  return server;
}
