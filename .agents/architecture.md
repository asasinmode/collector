# Architecture, `DamageSource`, Serialization, and CI

## Package layout

- `packages/shared` - Shared constants, serialization-sensitive definitions (`AbilityType`, `EffectObjectName`, `EFFECT_STRINGIFY_IDS`, `RETIRED_EFFECT_STRINGIFY_IDS`, `VariableType`), `ITEM_NAME_TO_ID`, stat calculation result types (`IStatsCalculationResult`, `IStatsCalculationVariables`), and small math utils.
- `packages/data` - Generated patch JSON (`files/`), typed data exports (`CHAMPIONS`, `useChampion`, `getLoadedChampion`, `ITEMS`, `ITEMS_BY_NAME`, `RUNES`, `EFFECTS`, `MISC`, `TEXT`, `UI`), game constants (`CONSTS`), and data-derived metadata (`src/meta.ts`).
- `packages/core` - Standalone game calculation engine:
  - `src/DamageSource.ts` - Main champion model, internal data lifecycle, watchers, granular per-slot/per-ability computeds with lazy tooltip getters (`createLazyGetter` + `variablesOnly` fast path), `isRanged`, and URL stringification/parsing.
  - `src/calculate/` - Staged stat pipeline (`championStats.ts`), damage/basic-attack pipeline (`damage.ts`), stacking and move-speed soft-cap helpers (`util.ts`).
  - `src/specifics/` - Entity-specific game logic (`champion/`, `championLoader.ts`, `item.ts`, `effect.ts`, `effectsMeta.ts`, `dragon.ts`, `rune.ts`, `misc.ts`, `index.ts`).
  - `src/variables/` - Resolves `@Variable@` tokens (`game.ts`) and stringtable references (`stringtable.ts`) from Community Dragon data.
  - `src/GameAbilityId.ts` and `src/misc.ts` - Compact ability identifiers and HTML/icon formatting helpers.
  - `docs/` - Human-readable in-game mechanics and observation logs.
- `packages/website` - Nuxt 4 (`compatibilityVersion: 5`) + Vue 3.6 Vapor + UnoCSS + LightningCSS app.
- `packages/issue-reporter` - Minimal dependencies Rust/WASM Cloudflare Worker for opening GitHub issues from requests sent by `packages/website/app/components/ReportIssueDialog.vue`.
- `scripts/` - `updateData.ts`, `updateTestFixture.ts`, `release.ts`, and `agent/` (AI inspection helpers).

## `DamageSource`: reactivity vs `isResultsCopy`

Normal `DamageSource` instances (scoreboard sources and targets) rely on Vue refs, computeds, and watchers:

- `stats` **MUST NOT** depend on downstream computeds like `damageIOVars` or `computed.effects` (see comments around `calculateStatsHooks` and `modifyVariableFunctions` in [DamageSource.ts](packages/core/src/DamageSource.ts)).
- `calculationDamageTarget` **MUST NOT** be read inside `taken` modifiers on `damageIOVars` or inside `stats` in ways that create a cross-source cycle.
- Watchers handle champion-change cleanup/setup, internal data cleanup on item/dragon changes, and `currentHealth` / `currentAbilityResource` clamping on max change. `internalData` also supports `_watchHandles` returned by `IChampionSpecific.setupData`.

Instances constructed with `isResultsCopy = true` (used by the results table and tooltip overrides) skip watchers and bypass Vue reactivity with `_rev`-invalidated `NonReactiveRef` / `NonReactiveComputed` holders:

- Writing `.value` or calling mutating methods invalidates cached getters on that instance and on sources targeting it.
- Nested in-place mutations do **not** auto-invalidate, and Vue templates/watchers will **not** react to `isResultsCopy` mutations. When assigning an `isResultsCopy` override to a Vue ref, you **MUST** populate `.champion.value` (and any other fields) before assigning it to the Vue ref (see `CalculatorEffectsDialog.vue`).

## Serialization & URL stringification

Configurations serialize into compact URL query strings via `DamageSource.stringifiedData` / `fromStringifiedData` and `GameAbilityId.stringify` / `parse`.

- `AbilityType`, `VariableType`, `DRAGON_SPECIFICS`, and each champion's `setupData` return object rely on key order. New keys **MUST** be appended at the end; existing keys **MUST NOT** be reordered or removed unless `STATE_VERSION` in [useCalculatorState.ts](packages/website/app/composables/useCalculatorState.ts) is bumped intentionally.
- Effect stringification uses manually assigned permanent base-60 IDs in `EFFECT_STRINGIFY_IDS` ([packages/shared/src/effect.ts](packages/shared/src/effect.ts)) rather than `EffectObjectName` key order. When adding an effect, assign the next unused ID from `EFFECT_STRINGIFY_ID_ALPHABET`. When removing an effect, you **MUST** move its ID into `RETIRED_EFFECT_STRINGIFY_IDS` and **MUST NOT** reuse retired IDs.
- Non-serialized fields on `internalData` (such as `_watchHandles`) **MUST** be prefixed with `_`.
- Effects that reference another `DamageSource` resolve through `sourcesTargetsRef` passed into the `DamageSource` constructor (the website passes scoreboard sources/targets from `useCalculatorState`).
- Serialization order and effect ID invariants are checked automatically by `packages/shared/test/invariants.test.ts` and `packages/core/test/invariants.test.ts`.

## CI and release workflows

- `.github/workflows/ci.yml` (`check / check` via `_check.yml`) is required by the `main` branch ruleset before merging PRs. You **MUST NOT** rename the `check` job in `ci.yml` or `_check.yml`, and **MUST NOT** add `paths` filters to `ci.yml`'s `pull_request` trigger (skipped required checks block PR merges).
- Website builds are gated to website-affecting paths: `deploy.yml` uses `on.push.paths`, and `_check.yml` checks PR changed files via `matchesWebsite`. If you add a new path consumed by `@lolcalc/website`, you **MUST** update both lists in sync.
- Shared Node/pnpm/install setup lives in `.github/actions/setup/action.yml`.
- `pnpm release` runs `scripts/release.ts` (lockstep version bump via `bumpp`, `pnpm check:release`, `chore: release v<version>` commit, tag, and push). GitHub Pages currently deploys on website-affecting pushes to `main` via `deploy.yml` (planned direction: deploy on tagged releases via `release.yml`).
