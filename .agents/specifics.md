# Implementing Specifics (Champions, Items, Effects, Dragons)

Before implementing a non-trivial champion, item, or effect specific, read the existing complex references:

- Champions: [Rammus.ts](packages/core/src/specifics/champion/Rammus.ts), [Ryze.ts](packages/core/src/specifics/champion/Ryze.ts), [Jayce.ts](packages/core/src/specifics/champion/Jayce.ts), [Rengar.ts](packages/core/src/specifics/champion/Rengar.ts)
- Items: Overlord's Bloodmail in [item.ts](packages/core/src/specifics/item.ts)
- Effects: Rell's passive in [effect.ts](packages/core/src/specifics/effect.ts)

## General architecture rules

- Keep `calculate/` and `DamageSource.ts` generic; isolate champion/item/effect quirks inside `specifics/`.
- `calculate/` **MUST NOT** runtime-import from `specifics/` (native ESM hits TDZ circular-init errors on `HOOK_PRIORITIES`; collect hooks on `DamageSource` instead).
- **Preserve concrete types:** Keep `CHAMPION_SPECIFICS`, `ITEM_SPECIFICS`, `EFFECT_SPECIFICS`, and `DRAGON_SPECIFICS` typed via `satisfies` rather than widening them to `: Record<...>`. Downstream code relies on concrete inferred properties (e.g. `TChampionSpecifics['Akali']['passive']['extraControls']`, `TChampionSpecifics['MonkeyKing']['passive']['maxStacks']`).
- **Mechanics comments:** For non-obvious verified in-game quirks, leave a brief inline comment linking to `packages/core/docs/special_mechanics.md#<anchor>` rather than duplicating full mechanics writeups in code.

## Champion specifics & lazy loading

- Each champion specific lives in `packages/core/src/specifics/champion/<ChampionId>.ts` and is lazy-loaded at runtime via [championLoader.ts](packages/core/src/specifics/championLoader.ts) (`useChampionSpecific` / `getLoadedChampionSpecific`).
- Add a champion to `IMPLEMENTED_CHAMPION_IDS` in [championLoader.ts](packages/core/src/specifics/championLoader.ts) once its non-passive abilities (QWER) are implemented.
- `specifics/champion.ts` statically barrels every champion via `champion/index.ts` for `scripts/updateData.ts` (`CHAMPION_SPECIFICS`) and exposes the shared champion interfaces, `IChampionInternalDataMap`, and lazy type-only `TChampionSpecifics` (`typeof champions`, so concrete per-champion helper lookups via `getLoadedChampionSpecific` / `useChampionSpecific` and `defineChampionConfigEls` require no manual registration). Runtime code in `@lolcalc/website` and `@lolcalc/core` (including `effect.ts` and `DamageSource.ts`) **MUST NOT** value-import `specifics/champion.ts`, `specifics/champion/index.ts`, or individual `specifics/champion/<Id>.ts` files (enforced by `packages/core/test/invariants.test.ts`). Champion-sourced effects automatically co-load their champion specific alongside the champion JSON in `DamageSource.addEffect` and read it via `getLoadedChampionSpecific` / `useChampionSpecific`.
- Declare champion state fields in `IChampionInternalDataMap` ([champion.ts](packages/core/src/specifics/champion.ts)), initialize and clamp them in `setupData`, and append new keys at the end to preserve URL serialization order.
- For static/placeholder variable entries that do not depend on a `DamageSource` (such as `f1: []` returning `0` or static constants), prefer `staticKnown` over dummy `known` + `calculate` pairs in `defineVariables` / `defineChampionVariables`. Pass cross-spell or variant-disambiguated keys via the 4th type parameter of `defineChampionVariables` instead of `as any`. Runtime `meta` and `uninteresting` lookups are case-insensitive, while TS types match exact JSON casing.

## Hook ordering (`HOOK_PRIORITIES`)

- Register hook ordering explicitly in `HOOK_PRIORITIES` ([specifics/index.ts](packages/core/src/specifics/index.ts)) whenever a hook depends on another hook's result (higher priority number runs later; default is `0`).
- Add a brief comment explaining the dependency (e.g. `/** must be after bloodmail, needs bonus ad */`).

## Stat snapshots

Some abilities and effects scale with a stat that can feed back into itself (e.g. AP -> MS -> Swiftmarch -> AP on Nami passive / Mel W / Lulu W, or AP -> HP -> Riftmaker -> AP on Lulu R) or snapshot a stat on activation (e.g. Akali passive attack range):

- Type the field in `IChampionInternalDataMap` with `IStatSnapshot` (`undefined` = inactive; `number` = snapshotted value).
- In `setupData`, preserve `undefined` when inactive and clamp to `Math.max(0, ...)` when set.
- Wire `effectControls` (`model`, `refresh`, `currentlySnapshot`) on the ability/effect specific so toggling snapshots the current stat and clicking refresh re-snapshots it.

## Items & `damageIOVars`

- **Plain optional chaining on `ITEMS_BY_NAME`:** Use `ITEMS_BY_NAME.<item>?.` only so top-level `ITEM_SPECIFICS` evaluation does not throw during partial single-item dev runs. At runtime every item and its `dataValues` are assumed to exist; you **SHOULD NOT** add `?? 0` / `?? {}` fallbacks, truthy `if (val)` wrappers, or `if (!ITEMS_BY_NAME.<item>) return` guards (and do not flag their absence in reviews).
- **Item `variables.calculate` fallback:** Item shop tooltips evaluate variables before the item is equipped. Whenever `variables.calculate` reads a cached `self.stats.value.variables.*` field, you **MUST** provide a fallback calculation when the cached stat variable is unset/zero.
- **`damageIOVars`:** Assign directly to `vars.tracking.*` and reuse it on `vars.dealt.*` rather than introducing redundant intermediate `const`s.
- **Effect UI registration:** Effects registered in `EFFECT_SPECIFICS` + `EFFECTS_META` auto-generate their UI controls. For champion/item/dragon configurable state, wire the UI control in `packages/website/app/components/{Champion,Item,Dragon}/index.ts` (see [.agents/website.md](.agents/website.md)).
