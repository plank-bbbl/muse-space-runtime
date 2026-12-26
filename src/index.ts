// @hatch/space-sdk — community compatibility implementation (server entry).
//
// Implements the subset of the Muse Space SDK surface that Space source
// code uses, so a Space can compile and run standalone under Bun:
//
//   import { defineAction, z, type ActionsModule, type Ctx }
//     from "@hatch/space-sdk";
//
// This is an independent reimplementation written from the usage surface,
// not a copy of the platform SDK. Non-official; see README.

import { z } from "zod";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";

export { z };

/** Per-request context handed to every action handler. */
export interface Ctx {
  /**
   * Drizzle database handle (bun:sqlite). Pass the space's schema module
   * as the type argument: `ctx.db<typeof schema>()`.
   */
  db<TSchema extends Record<string, unknown> = Record<string, never>>(): BunSQLiteDatabase<TSchema>;
  /**
   * Ask connected clients to refetch queries. In this standalone runtime
   * it is a no-op: the client refetches after its own mutations, and there
   * is no platform push channel. Kept for source compatibility.
   */
  invalidateQueries(): void;
}

export interface ActionDef<TRequest, TResponse> {
  description?: string;
  request: z.ZodType<TRequest>;
  response: z.ZodType<TResponse>;
  handler: (ctx: Ctx, args: TRequest) => Promise<TResponse> | TResponse;
}

/** Define one typed action. Identity function at runtime. */
export function defineAction<TRequest, TResponse>(
  def: ActionDef<TRequest, TResponse>,
): ActionDef<TRequest, TResponse> {
  return def;
}

/** The shape of a space's exported `Actions` object. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ActionsModule = Record<string, ActionDef<any, any>>;
