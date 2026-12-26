// @hatch/space-sdk/fields — community compatibility implementation.
//
// Space source imports this as a Bun macro:
//
//   import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
//   const FIELDS = actionFields<typeof Actions>();
//   <textarea {...FIELDS.generate.input} />
//
// On the platform the macro derives form-field props (name, required,
// maxLength, ...) from each action's zod request schema at build time.
// The generic type argument is erased before the macro runs, so a macro
// cannot recover the schema standalone. Instead, this package's
// buildClient() strips the `with { type: "macro" }` attribute and bundles
// this runtime version: a Proxy that yields `{ name: <field> }` for any
// `FIELDS.<action>.<field>` access, which is what form spreading needs.
// Server-side zod validation still enforces the real constraints.

import type { ActionsModule } from "./index";

export type ActionFields<TActions extends ActionsModule> = {
  [K in keyof TActions]: Record<string, { name: string }>;
};

export function actionFields<TActions extends ActionsModule>(): ActionFields<TActions> {
  return new Proxy(
    {},
    {
      get: () =>
        new Proxy(
          {},
          {
            get: (_target, field) => ({ name: String(field) }),
          },
        ),
    },
  ) as ActionFields<TActions>;
}
