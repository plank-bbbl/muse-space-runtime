// @hatch/space-sdk/client — community compatibility implementation.
//
//   import { createActionClient, spaceQueryClient, SafeAreaTopScrim,
//            type ApiRequest, type ApiResponse } from "@hatch/space-sdk/client";
//
// createActionClient returns a typed proxy that POSTs `{action, args}` to
// `./actions` (relative to the page), matching the standalone server in
// this package (`muse-space dev`).

import { QueryClient } from "@tanstack/react-query";
import type { CSSProperties, ReactElement } from "react";
import type { ActionDef, ActionsModule } from "./index";

/** Shared React Query client for the space. */
export const spaceQueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export type ApiRequest<TActions extends ActionsModule, TName extends keyof TActions> =
  TActions[TName] extends ActionDef<infer TReq, unknown> ? TReq : never;

export type ApiResponse<TActions extends ActionsModule, TName extends keyof TActions> =
  TActions[TName] extends ActionDef<unknown, infer TRes> ? TRes : never;

export type ActionClient<TActions extends ActionsModule> = {
  [K in keyof TActions]: (
    args: ApiRequest<TActions, K>,
  ) => Promise<ApiResponse<TActions, K>>;
};

export interface ActionClientOptions {
  /** RPC endpoint. Defaults to `./actions` relative to the current page. */
  endpoint?: string;
}

export function createActionClient<TActions extends ActionsModule>(
  options: ActionClientOptions = {},
): ActionClient<TActions> {
  const endpoint = options.endpoint ?? "./actions";
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        return async (args: unknown) => {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: prop, args: args ?? {} }),
          });
          const data = (await res.json().catch(() => null)) as
            | { ok: true; result: unknown }
            | { ok: false; error: string }
            | null;
          if (!res.ok || !data || data.ok !== true) {
            throw new Error(
              data && data.ok === false ? data.error : `action ${prop} failed: HTTP ${res.status}`,
            );
          }
          return data.result;
        };
      },
    },
  ) as ActionClient<TActions>;
}

/**
 * Top safe-area scrim: a fixed bar covering the notch/status-bar inset so
 * scrolled content does not show through above the app chrome.
 */
export function SafeAreaTopScrim({
  backgroundColor = "transparent",
}: {
  backgroundColor?: string;
}): ReactElement {
  const style: CSSProperties = {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    height: "env(safe-area-inset-top, 0px)",
    backgroundColor,
    zIndex: 50,
    pointerEvents: "none",
  };
  return <div aria-hidden="true" style={style} />;
}
