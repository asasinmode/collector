# Testing, Game Data, and Agent Scripts

## Core testing rules

- Tests use Node's built-in test runner (`node --test`) with a minimal custom reporter ([scripts/testReporter.ts](scripts/testReporter.ts)) that only prints failures and a one-line summary (set `TEST_VERBOSE=1` for full `spec` output, or run a single file directly with `node <file>`).
- **Concrete in-game values only:** Stat, damage, and variable tests **MUST** assert literal values confirmed from in-game observations (provided by the user in the conversation or recorded in `packages/core/docs/observations/`). Never guess or calculate expected values with formulas in tests. If you lack confirmed numbers, ask the user to test in-game.
- **Patch-pinned fixtures:** Tests load pinned patch data from `packages/core/test/fixtures/` via `setupPatchFixture`. You **MUST NOT** mutate old patch fixtures just to make a failing test pass; verify the current behavior in-game and move/add tests on the current patch.
- **Item references & typing:** Tests **SHOULD** reference items via `ITEMS_BY_NAME.<name>` (never raw IDs like `ITEMS['1083']`; append missing items to `ITEM_NAME_TO_ID` in [packages/shared/src/index.ts](packages/shared/src/index.ts)), and type every `internalItemData` object with `satisfies IInternalItemDataOf<'item1' | 'item2'>`.
- **Damage assertions:** Tests in `packages/core/test/damage/` **MUST** assert in-game rounded integers (`{ floor, round }`) via `setupDamagePair`, `assertBasicAttackDamage`, `assertAbilityDamage`, `assertItemDamage`, `assertDragonSoulDamage`, and `assertEffectDamage` in [packages/core/test/damage/utils.ts](packages/core/test/damage/utils.ts) - never unrounded floats.
- **Debugging failures:** Failing `typedPartialDeepStrictEqual` assertions print a `http://localhost:3000/?v=1&src=...` link that you can inspect directly with `node scripts/agent/evalUrl.ts "<url>"`.
- **Targeted runs:** Prefer running a single file (`node packages/core/test/damage/26.23.test.ts`) or `--test-name-pattern`:
  ```sh
  pnpm test:core -- --test-name-pattern "Vladimir"
  ```
  Note: Node's `test.only` only works in subtests when the parent uses `test.only`, calls `t.runOnly(true)`, and the subtest passes `{ only: true }`.

## Game data & fixture scripts

- **Update game data:**
  ```sh
  node scripts/updateData.ts [patch]
  ```
  Pulls from Data Dragon and Community Dragon into `packages/data/files/*.json`, caches raw downloads in `scripts/.cache/[patch]`, and reports unresolved variables and unknown HTML tags. Fix bad tooltips, missing variants, or extraction issues in `scripts/updateData.ts` or via specific hooks (`preplaceTooltipText`, `modifyVariantData`, `preplaceTextInventory`, `additionalVariantsObjectNames`, `omittedVariantObjectNames`) - never hand-edit generated JSON.
- **Update test fixtures:**
  ```sh
  node scripts/updateTestFixture.ts <patch> -c Vladimir:passive,q -i shadowflame,rabadon -d infernal:stack -e SummonerHaste -q mid
  ```

## Agent inspection tools (`scripts/agent/`)

Before writing ad-hoc `node -e` snippets or grepping giant JSON files, check [scripts/agent/README.md](scripts/agent/README.md):

- `scripts/agent/inspectData.ts` - Inspects `@lolcalc/data` for items, champions/abilities, dragons, or effects in one call.
- `scripts/agent/evalUrl.ts` - Evaluates any lolcalc URL or failing-test debug link using `isResultsCopy = true` + `applyEffectsFromTo` (also exports `loadUrlState`).
- `scripts/agent/evalBuild.ts` - Builds and evaluates a `DamageSource` from CLI flags (optionally against a patch fixture) across one or more HP values (also exports `buildDamageSource`).
