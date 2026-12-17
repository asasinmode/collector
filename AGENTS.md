# lolcalc

Monorepo for [lolcalc.app](https://lolcalc.app), a League of Legends build-comparison calculator and game data explorer. The core goal is matching the exact numbers the game shows for champions, items, runes, dragons, role quests, and buffs/debuffs across arbitrary combinations.

## Scope and core principles

- **In-game accuracy first.** Formulas model what League actually calculates, verified against live practice-tool/in-game observations. When existing game data or docs are insufficient to be sure how a mechanic or edge case behaves, do your best with what is known and ask the user to verify or gather concrete values in-game. Known margins of error (documented in [about.vue](packages/website/app/pages/about.vue)): max HP/mana (`+/- 1`, from in-game HP ceiling / mana flooring and float precision), Rapid Firecannon attack range (`+/- 1`), and Overlord's Bloodmail Retribution AD (`+/- 1` within `+/- 0.5%` current HP).
- **Build comparison, not a combo simulator.** Full ability combos (e.g., `Q + W + AA + E + R`) are out of scope; the results table's `custom total` section covers summing arbitrary rows.
- **Current alpha scope.** Stats and basic attack damage for all champions' **passives**, items, **rune shards**, dragons, role quests, and effects. Non-passive abilities (QWER) are only implemented for champions listed in `IMPLEMENTED_CHAMPION_IDS` in [championLoader.ts](packages/core/src/specifics/championLoader.ts); rune paths are not implemented yet. See [ROADMAP.md](ROADMAP.md) before assuming a missing system is a bug.
- **Local-first answers.** If a user asks a build/mechanics question that can be answered by running `@lolcalc/core` or inspecting data locally, do that instead of suggesting issues or PRs to maintainers (see [README.md](README.md)).

## Mental model

Data flows one way: `scripts/updateData.ts` pulls from Data Dragon and Community Dragon into `packages/data/files/*.json` -> `@lolcalc/core` turns that data into reactive `DamageSource` instances -> `@lolcalc/website` renders the calculator UI.

Key domain rules from [guide.vue](packages/website/app/pages/guide.vue):

- **Scoreboard mutates, results view.** All champion edits happen on scoreboard items (_damage sources_ and _damage targets_). The results table is view-only and evaluates each `(source, target)` column against cloned targets (`isResultsCopy = true` + `applyEffectsFromTo`).
- **"Apply X on target" is strictly one-way.** Target-affecting toggles on a _source_ apply to every _target_ it is calculated against. Target-side "apply on target" toggles are ignored, even when **flip target vs source** is checked (flipping inspects the target while hit by the source).
- **External effects vs config elements.** An effect set via a non-empty dedicated _config element_ overrides the same effect applied through the _effects dialog_. Effects that scale with non-deterministic stats (e.g., Nami passive AP) snapshot values and require manual refresh.

## Ways to hurt yourself

1. **Fabricating or calculating expected values in core tests.** Core stat and variable tests must assert **concrete, literal values confirmed from in-game observations**, backed by patch-pinned fixtures in `packages/core/test/fixtures/`. If the user has already provided confirmed in-game numbers in the conversation, use them directly; otherwise never guess or compute expected values with formulas in tests (ask the user to verify in-game instead), and never mutate old patch fixtures just to make a test pass - verify in-game and move/add tests on the current patch.
2. **Reordering serialization-sensitive keys.** Configurations serialize into compact URL query strings via key/array indices (`DamageSource.stringifiedData` / `fromStringifiedData`, `GameAbilityId.stringify` / `parse`). Reordering keys in `AbilityType`, `EffectObjectName`, or `VariableType` ([packages/shared/src/index.ts](packages/shared/src/index.ts)), `DRAGON_SPECIFICS`, or a champion's `setupData` return object silently breaks saved/shared links unless `STATE_VERSION` in [useCalculatorState.ts](packages/website/app/composables/useCalculatorState.ts) is bumped intentionally. Always append new keys at the end; prefix non-serialized `internalData` properties with `_`.
3. **Putting UnoCSS utility classes in Vue `<template>` markup.** `@lolcalc/website` uses UnoCSS (`presetWind4`, `presetIcons`), but styling must be written as regular CSS inside `<style>` blocks using `--at-apply` and the declared cascade (`@layer base, page, utilities, components, overrides;`). The only utility-like classes in templates are icon names (e.g. `i-ph:info`) on `<Icon>`.
4. **Creating Vue reactivity cycles, misusing non-reactive `isResultsCopy` clones, or breaking Vapor mode.** Normal `DamageSource` instances rely on Vue refs, computeds, and watchers - never let `stats` depend on downstream computeds like `damageIOVars` or `computed.effects` (see comments around `calculateStatsHooks` and `modifyVariableFunctions` in [DamageSource.ts](packages/core/src/DamageSource.ts)). Instances constructed with `isResultsCopy = true` bypass Vue reactivity (`NonReactiveRef`/`NonReactiveComputed` invalidated via `_rev`): `.value` writes and mutating methods invalidate cached getters on that instance (and sources targeting it), but nested in-place mutations do not auto-invalidate and Vue watchers/templates will not react to them (populate `.champion.value` before assigning an `isResultsCopy` override to a Vue ref, as in `CalculatorEffectsDialog.vue`). Website components use `<script setup vapor lang="ts">` (Vue 3.6 Vapor mode; `app.vue` and `pages/*.vue` remain non-vapor).
5. **Using non-erasable TypeScript syntax or bypassing pnpm catalogs.** Node executes `.ts` files natively with `erasableSyntaxOnly: true`, `verbatimModuleSyntax: true`, and `allowImportingTsExtensions: true`. Never use TS `enum`, namespaces, or constructor parameter properties; always use `import type` (`oxlint` errors on value-importing types). `pnpm-workspace.yaml` enforces `catalogMode: strict` - add any new dependency to a catalog rather than pinning versions directly in a package's `package.json`.
6. **Hand-editing generated data JSON.** `packages/data/files/**/*.json` is generated by `scripts/updateData.ts` (and ignored by `oxlint`/`oxfmt`). Fix bad tooltips, missing variants, or extraction bugs in `scripts/updateData.ts` or via specific hooks (`preplaceTooltipText`, `modifyVariantData`, `preplaceTextInventory`, `additionalVariantsObjectNames`, `omittedVariantObjectNames`).
7. **Value-importing `specifics/champion.ts` (`CHAMPION_SPECIFICS`) in `@lolcalc/website` or `DamageSource.ts`.** `champion.ts` statically imports every champion via `champion/index.ts` (intended for `scripts/updateData.ts` and types). Pulling it into website/core runtime bundles collapses per-champion code splitting back into the initial `core` chunk. Use `import type` + [championLoader.ts](packages/core/src/specifics/championLoader.ts) (`useChampionSpecific` / `getLoadedChampionSpecific` / `IMPLEMENTED_CHAMPION_IDS`) or direct `specifics/champion/<ChampionId>.ts` imports instead.

## Where code lives

- `packages/shared` - Shared constants, serialization-sensitive enums (`AbilityType`, `EffectObjectName`, `VariableType`), `ITEM_NAME_TO_ID`, stat calculation result types (`IStatsCalculationResult`, `IStatsCalculationVariables`), and small math utils.
- `packages/data` - Generated patch JSON (`files/`), typed data exports (`CHAMPIONS`, `useChampion`, `getLoadedChampion`, `ITEMS`, `ITEMS_BY_NAME`, `RUNES`, `EFFECTS`, `MISC`, `TEXT`, `UI`), game constants (`CONSTS`), and data-derived metadata (`src/meta.ts`).
- `packages/core` - Standalone game calculation engine:
  - `src/DamageSource.ts` - Main champion model (Vue-reactive on normal instances; non-reactive `_rev`-invalidated `NonReactiveRef`/`NonReactiveComputed` on `isResultsCopy` instances), internal data lifecycle, watchers, granular per-slot/per-ability computeds with lazy tooltip getters (`createLazyGetter` + `variablesOnly` fast path), dedicated `isRanged` computed, and URL stringification/parsing (`sourcesTargetsRef` resolves cross-source effects).
  - `src/calculate/` - Staged stat pipeline (`championStats.ts`), damage/basic-attack pipeline (`damage.ts`), stacking and move-speed soft-cap helpers (`util.ts`).
  - `src/specifics/` - Entity-specific game logic: `champion/<ChampionId>.ts` (lazy-loaded via `championLoader.ts` with `useChampionSpecific`/`getLoadedChampionSpecific`/`IMPLEMENTED_CHAMPION_IDS`, plus static barrel `champion/index.ts` -> `champion.ts` for `scripts/updateData.ts` and `IChampionInternalDataMap`/`TChampionSpecifics`), `item.ts`, `effect.ts` + `effectsMeta.ts`, `dragon.ts`, `rune.ts`, `misc.ts`. Hook ordering (`HOOK_PRIORITIES`) and `defineVariables` live in `src/specifics/index.ts`.
  - `src/variables/` - Resolves `@Variable@` tokens (`game.ts`) and stringtable references (`stringtable.ts`) from Community Dragon data.
  - `src/GameAbilityId.ts` & `src/misc.ts` - Compact ability identifiers and HTML/icon formatting helpers.
  - `docs/` - Human-readable in-game mechanics and test records (no code or implementation details). Read [damage_mults.md](packages/core/docs/damage_mults.md) before changing damage multipliers or reductions.
  - `test/` - Node built-in test runner suites (`championStats/`, `damage/`, `variables/`, `DamageSource/`) and patch-pinned `fixtures/`. Helpers live in [test/utils.ts](packages/core/test/utils.ts) and [test/damage/utils.ts](packages/core/test/damage/utils.ts).
- `packages/website` - Nuxt 4 (`compatibilityVersion: 5`) + Vue 3.6 Vapor + UnoCSS + LightningCSS app:
  - `app/composables/useCalculatorState.ts` - Calculator state, URL/session persistence (`STATE_VERSION`), and custom result sections (`stats`, `basicAttack`, `customTotal`, `customValue`). State restores in both `app.vue` (initial query) and `CalculatorResultsTable.vue` (between-page navigation).
  - `app/components/{Champion,Item,Dragon,Effect}/index.ts` & `app/utils/component.ts` - Declarative config UI factories (`booleanConfigEl`, `numberConfigEl`, `progressConfigEl`, `enumConfigEl`) plus custom Vue components for complex cases. Effect config elements auto-generate from `EFFECT_SPECIFICS`.
  - `app/components/Calculator/` (scoreboard, results table, effects dialog, `ConfigEl/*`) and `app/components/Lol/` (champ select, item shop, rune select, hover tooltips).
  - `app/pages/{index,guide,about}.vue` - Calculator, UI guide/tutorials, and about/discrepancies pages.
  - `modules/fluid-variables.ts` - Scans `.vue`/`.css` for `--fluid-[fX-]A-B[-tY]` and `--vfluid-...` and generates responsive `clamp()` custom properties.
  - `external.ts` - `KNOWN_GAME_DESCRIPTION_TAGS` consumed by `scripts/updateData.ts`.
- `scripts/` - `updateData.ts` (syncs Data Dragon / Community Dragon data, caches downloads in `scripts/.cache/[patch]`, reports unresolved variables/tags), `updateTestFixture.ts` (populates patch fixtures), and `agent/` (agent-only helpers for inspecting `@lolcalc/data` and evaluating builds or lolcalc URLs; see [scripts/agent/README.md](scripts/agent/README.md)).

## Working in specifics

Before implementing a non-trivial champion, item, or effect specific, read the existing complex references: [Rammus.ts](packages/core/src/specifics/champion/Rammus.ts), [Ryze.ts](packages/core/src/specifics/champion/Ryze.ts), [Jayce.ts](packages/core/src/specifics/champion/Jayce.ts), [Rengar.ts](packages/core/src/specifics/champion/Rengar.ts), Overlord's Bloodmail in [item.ts](packages/core/src/specifics/item.ts), and Rell's passive in [effect.ts](packages/core/src/specifics/effect.ts).

- Keep `calculate/` and `DamageSource.ts` generic; isolate champion/item/effect quirks inside `specifics/`. Never runtime-import `specifics/` from `calculate/` (native ESM `.ts` execution hits TDZ circular-init errors on `HOOK_PRIORITIES` - collect hooks on `DamageSource` instead).
- **Preserve concrete types on specifics.** Keep `CHAMPION_SPECIFICS`, `ITEM_SPECIFICS`, `EFFECT_SPECIFICS`, and `DRAGON_SPECIFICS` typed via `satisfies` rather than widening them to `: Record<...>`. Concrete inferred types ensure custom entity properties (e.g. `TChampionSpecifics['Akali']['passive']['extraControls']`, `TChampionSpecifics['MonkeyKing']['passive']['maxStacks']`) stay statically checked.
- Declare champion state fields in `IChampionInternalDataMap` ([champion.ts](packages/core/src/specifics/champion.ts)), initialize and clamp them in `setupData`, and preserve key order.
- If `effect.ts` statically imports a new champion specific (and registers it with `registerLoadedChampionSpecifics`), also exclude that file in `championLoader.ts`'s `import.meta.glob` pattern so Vite/Rolldown does not emit `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings or stub chunks.
- Register hook ordering explicitly in `HOOK_PRIORITIES` ([specifics/index.ts](packages/core/src/specifics/index.ts)) when a hook depends on another hook's result (higher priority runs later).
- Use plain optional chaining on `ITEMS_BY_NAME.<item>?.` (only so top-level `ITEM_SPECIFICS` evaluation doesn't throw during partial single-item dev runs). At runtime every item and its `dataValues` are assumed to exist - do **not** add `?? 0` / `?? {}` fallbacks, `if (val)` truthy wrappers, or `if (!ITEMS_BY_NAME.<item>) return` guards, and do not flag missing fallbacks in code review.
- In `damageIOVars`, assign directly to `vars.tracking.*` and reuse it on `vars.dealt.*` instead of introducing redundant intermediate `const`s.
- In item `variables.calculate`, always provide a fallback calculation when reading cached `self.stats.value.variables.*` fields - item shop tooltips compute variables before the item is equipped.
- When adding configurable state, wire its UI control in `packages/website/app/components/{Champion,Item,Dragon}/index.ts` (check `utils/component.ts` and `ConfigEl/*` first, since config helpers differ slightly in supported props like tooltips/snapshots). In `Champion/index.ts`, wrap configs that read fields from a champion specific with `lazyChampionConfig` (instead of importing `CHAMPION_SPECIFICS`) so champion specifics stay code-split. Effects registered in `EFFECT_SPECIFICS` + `EFFECTS_META` auto-generate their UI.

## Verifying and commands

All checks are fast (usually under a few seconds):

```sh
# All CI package checks in parallel (test + lint + fmt:check + typecheck:packages; ~2-3s, prefer this before finishing)
pnpm check

# Tests (Node built-in test runner; keep using it)
node packages/core/test/damage/26.23.test.ts    # fast, untruncated single-file iteration
pnpm test                                       # full suite (~1s)
pnpm test:core
pnpm test:shared
pnpm test:core -- --test-name-pattern "Vladimir"

# Typecheck (tsgo for packages + nuxt typecheck for website)
pnpm typecheck
pnpm typecheck:packages
pnpm typecheck:website

# Lint and format (oxlint with type-aware rules + oxfmt)
pnpm lint
pnpm lint:fix
pnpm fmt
pnpm fmt:check

# Release (lockstep version bump + checks + tag + push)
pnpm release

# Website dev server and static build
pnpm --filter @lolcalc/website dev
pnpm --filter @lolcalc/website build   # alias for `nuxt generate`

# Game data and test fixture scripts
node scripts/updateData.ts [patch]
node scripts/updateTestFixture.ts <patch> -c Vladimir:passive,q -i shadowflame,rabadon -d infernal:stack -e SummonerHaste -q mid
```

CI workflow notes:

- `.github/workflows/ci.yml` (`check / check` via `_check.yml`) is required by the `main` branch ruleset before merging PRs. Never rename the `check` job in `ci.yml` or `_check.yml`, and never add `paths` filters to `ci.yml`'s `pull_request` trigger (skipped checks leave PRs stuck waiting on the required check).
- Website builds are gated to website-affecting paths: `deploy.yml` uses `on.push.paths`, and `_check.yml` checks PR changed files via the GitHub API (`matchesWebsite`) to skip `build-website` when a PR does not touch website-affecting files. Keep both path lists in sync if adding new paths consumed by `@lolcalc/website`.
- Shared Node/pnpm/install setup lives in `.github/actions/setup/action.yml`. GitHub Pages currently deploys on website-affecting pushes to `main` via `deploy.yml` (single job); the planned direction is moving GitHub Pages deploys into `release.yml` so production deploys only on tagged releases.

Typechecking notes:

- `pnpm typecheck:website` (`nuxt typecheck` via `vue-tsc` + `tsgo` bridge) currently emits many false-positive template errors (`Cannot find name`, implicit `any`) on large `<script setup vapor>` components (notably `LolItemShop.vue`, `CalculatorScoreboardItem.vue`, `LolItemDescription.vue`, `ChampionApheliosAbilities.vue`, `CalculatorScoreboard.vue`). Filter diagnostics to the files you touched and judge whether each error is real; if an LSP MCP (e.g. Serena) is available, per-file LSP diagnostics give a much cleaner signal on `.vue` files.

Testing notes:

- Prefer `--test-name-pattern` for targeted test runs. (`test.only` works in subtests only if the parent uses `test.only` + `t.runOnly(true)` and the subtest passes `{ only: true }`.)
- In tests, always reference items via `ITEMS_BY_NAME.<name>` (never raw IDs like `ITEMS['1083']`; append missing items to `ITEM_NAME_TO_ID` in `packages/shared/src/index.ts`), and type every `internalItemData` object with `satisfies IInternalItemDataOf<'item1' | 'item2'>`.
- Failing `typedPartialDeepStrictEqual` assertions print a `http://localhost:3000/?v=1&src=...` link so you can open the exact failing `DamageSource` in the local dev server.
- Damage tests in `packages/core/test/damage/` assert in-game rounded integers (`{ floor, round }`) via `setupDamagePair`, `assertBasicAttackDamage`, `assertAbilityDamage`, `assertItemDamage`, `assertDragonSoulDamage`, and `assertEffectDamage` in [test/damage/utils.ts](packages/core/test/damage/utils.ts) - never unrounded floats.

## Taste and conventions

- **Minimal dependencies:** Keep external packages to a bare minimum. No UI libraries and no general-purpose utility suites (like VueUse) - write small, focused code tailored to `lolcalc`'s exact needs.
- **Large files and classes are fine:** Self-contained large files (e.g. `DamageSource.ts`, `item.ts`, `effect.ts`) are intentional. Do not preemptively split files just for size unless asked or required for a concrete technical reason (such as fixing typechecking).
- **Function declarations:** Prefer classic `function name() {}` declarations over `const name = () => {}` for named functions whenever possible. Arrow functions are fine for inline callbacks, object properties (such as hooks/handlers in `specifics/`), when lexical `this` from an outer scope is required, or when typing a function variable against an existing function type.
- **Formatting:** Tabs, single quotes, semicolons, trailing commas, `printWidth: 240`, sorted imports (`.oxfmtrc.json`, `.editorconfig`). `lint-staged` automatically runs `oxlint --fix` and `oxfmt` on staged files on commit, so you do not need to run `pnpm fmt` separately before committing (only run `pnpm lint` if checking for unfixable lint errors beforehand).
- **Commit messages:** Follow standard [Conventional Commits](https://www.conventionalcommits.org/). Release notes are generated directly from commit messages on `v*` tags via `changelogithub`.
- **No em dashes:** Do not use em dashes (`—`) or en dashes (`–`) in comments, docs or UI text. Use standard ASCII punctuation (commas, colons, parentheses, periods, or hyphens `-`) instead.
- **Types and lint:** Prefix new types and interfaces with `I` (e.g. `IChampionSpecific`, `IOverrides`; `T` is used for `typeof`-derived concrete types like `TItems`). Prefer `interface` over `type` for object definitions (`typescript/consistent-type-definitions`), `import type` for type-only imports (`typescript/consistent-type-imports`), and `console.warn`/`console.error` only (`no-console` is disabled only in `scripts/`). Respect `noUncheckedIndexedAccess: true`.
- **Docs:** Keep [packages/core/docs/](packages/core/docs) human-readable and strictly about game mechanics and test observations (no code or implementation details). See [CONTRIBUTING.md](CONTRIBUTING.md) for deeper architecture walkthroughs and contributor guidelines.
