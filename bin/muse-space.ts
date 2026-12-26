#!/usr/bin/env bun
// muse-space — run a Muse TypeScript Space standalone.
//
//   muse-space dev [space-dir] [--port 3000] [--no-build]
//   muse-space build [space-dir]

import { resolve } from "node:path";
import { buildClient } from "../src/build";
import { serveSpace } from "../src/server";

const [command, ...rest] = process.argv.slice(2);

function parseArgs(args: string[]) {
  let dir = ".";
  let port = 3000;
  let build = true;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--port") port = Number(args[++i]);
    else if (arg === "--no-build") build = false;
    else if (!arg.startsWith("--")) dir = arg;
  }
  return { dir: resolve(dir), port, build };
}

if (command === "dev" || command === "serve") {
  const { dir, port, build } = parseArgs(rest);
  await serveSpace({ root: dir, port, build });
} else if (command === "build") {
  const { dir } = parseArgs(rest);
  await buildClient({ root: dir });
  console.log("Client built to client/dist");
} else {
  console.log(`muse-space — run a Muse TypeScript Space standalone

Usage:
  muse-space dev [space-dir] [--port 3000] [--no-build]
  muse-space build [space-dir]
`);
  process.exit(command ? 1 : 0);
}
