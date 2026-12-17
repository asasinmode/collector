---
name: update-patch-data
description: Update @lolcalc/data to a new League of Legends patch via scripts/updateData.ts and triage unresolved variables, unknown description tags, and broken tooltips. Use when syncing game data to a new patch.
---

# Updating Patch Data

## 1. Run `updateData.ts`

```sh
node scripts/updateData.ts [patch]
```

Raw downloads from Data Dragon and Community Dragon are cached under `scripts/.cache/[patch]/`. Never hand-edit `packages/data/files/**/*.json`.

## 2. Triage script warnings

Inspect warnings printed by `updateData.ts`:

- **Unknown HTML/description tags:** Check whether the tag is a new Riot tooltip tag that should be added to `KNOWN_GAME_DESCRIPTION_TAGS` in `packages/website/external.ts` (and styled in `@lolcalc/website` if needed), or stripped/normalized in `scripts/updateData.ts`.
- **Unresolved `@Variable@` tokens or broken tooltips:** Inspect the affected champion/item/effect with `node scripts/agent/inspectData.ts` and raw `scripts/.cache/[patch]/` files. Fix extraction bugs in `scripts/updateData.ts` or via specific hooks (`preplaceTooltipText`, `modifyVariantData`, `preplaceTextInventory`, `additionalVariantsObjectNames`, `omittedVariantObjectNames`).
- **Missing `ITEM_NAME_TO_ID` entries:** Append newly introduced items to `ITEM_NAME_TO_ID` in `packages/shared/src/index.ts`.

## 3. Verify and commit

- Run `pnpm check` to ensure existing patch-pinned tests, lint, formatting, and package types stay green.
- If any mechanic changed on the new patch, do **not** mutate old patch fixtures; verify in-game and add/migrate tests on the new patch using `scripts/updateTestFixture.ts`.
- Use Conventional Commit message format `feat(data): update to patch <patch>` for data updates.
