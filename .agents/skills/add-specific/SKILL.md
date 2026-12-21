---
name: add-specific
description: End-to-end checklist for implementing or updating a champion passive/ability, item, effect, or dragon specific across @lolcalc/core and @lolcalc/website. Use when adding or modifying game-entity specifics.
---

# Adding or Updating a Specific

## 1. Inspect game data first

Read [.agents/specifics.md](../../specifics.md) and inspect the generated `@lolcalc/data` entry before writing code:

```sh
node scripts/agent/inspectData.ts champ <ChampionId> [p|q|w|e|r]
node scripts/agent/inspectData.ts item <itemKeyOrId>
node scripts/agent/inspectData.ts effect <effectKey>
node scripts/agent/inspectData.ts dragon <DragonName> [stack|soul]
```

If raw Community Dragon data is needed, check `scripts/.cache/[patch]/`.

## 2. Check relevant reference specifics

For non-trivial mechanics, read the closest existing reference before designing hooks or state:

- Champions: `Rammus.ts`, `Ryze.ts`, `Jayce.ts`, `Rengar.ts` in `packages/core/src/specifics/champion/`
- Items: Overlord's Bloodmail in `packages/core/src/specifics/item.ts`
- Effects: Rell's passive in `packages/core/src/specifics/effect.ts`

## 3. Implement in `@lolcalc/core`

- **State & serialization:** Declare champion state fields in `IChampionInternalDataMap` (`packages/core/src/specifics/champion.ts`), initialize and clamp in `setupData`, and append new keys at the end (prefix non-serialized fields with `_`). For new effects, assign the next unused ID in `EFFECT_STRINGIFY_IDS` (`packages/shared/src/effect.ts`).
- **Hook ordering:** Add explicit entries with dependency comments in `HOOK_PRIORITIES` (`packages/core/src/specifics/index.ts`) whenever execution order matters.
- **Stat snapshots:** If a scaling stat can feed back into itself or snapshots on cast, use `IStatSnapshot` + `effectControls` (`model`, `refresh`, `currentlySnapshot`).
- **Lazy loading:** Add champion IDs to `IMPLEMENTED_CHAMPION_IDS` in `championLoader.ts` once QWER are implemented. Never statically import individual champion specifics in runtime code (`effect.ts` and `DamageSource.ts` read them via `getLoadedChampionSpecific` / `useChampionSpecific`).
- **Items:** Use plain optional chaining `ITEMS_BY_NAME.<item>?.` (no defensive `?? 0` guards). Always provide a fallback in `variables.calculate` when reading `self.stats.value.variables.*` so unequipped shop tooltips compute correctly.
- **Damage/heal pipelines:** Consult `packages/core/docs/damage.md` or `packages/core/docs/heal_shield.md` before changing `damageIOVars` or damage/heal pipelines.
- **Special mechanics (on demand):** If working on a champion or bespoke item that may have verified quirks, search `packages/core/docs/special_mechanics.md` for its `###` section rather than reading the whole file.

## 4. Wire UI in `@lolcalc/website` (if configurable)

Read [.agents/website.md](../../website.md):

- Wire controls in `packages/website/app/components/{Champion,Item,Dragon}/index.ts` (use `(id, Champ) => ...` callbacks in `defineChampionConfigEls` for champion specifics; never value-import `CHAMPION_SPECIFICS`).
- Effects in `EFFECT_SPECIFICS` + `EFFECTS_META` auto-generate their UI controls.
- Keep Vue components in `<script setup vapor lang="ts">` and put UnoCSS styles in `<style>` via `--at-apply` (no utility classes in `<template>`).

## 5. Verify

- Sanity-check calculated stats, variables, and tooltips with `scripts/agent/evalBuild.ts` or `scripts/agent/evalUrl.ts`.
- Add concrete, in-game-verified tests (or ask the user to verify edge-case numbers in-game; never fabricate expected test values).
- Run `pnpm check`, plus `pnpm typecheck:website` (filtered to touched files) if website files changed.
