# lolcalc

Monorepo for [lolcalc.app](https://lolcalc.app), a League of Legends build-comparison calculator and game data explorer. The core goal is matching the exact numbers the game shows across arbitrary combinations of champions, items, runes, dragons, role quests, and buffs/debuffs.

`AGENTS.md` and `.agents/` describe how the codebase works and why. They are a map, not a standard: where docs and `src/` or tests disagree, the code wins and the docs get updated.

- **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, and **MAY** use RFC 2119 meanings. They mark real invariants (accuracy, serialization contracts, runtime boundaries, reactivity) rather than casual style.
- If a rule here fights the task in front of you, say so and confirm with the user before breaking it.
- **Keeping docs fresh:** Most code changes do not need a doc update. However, if your changes contradict or obsolete an existing rule, trap, or path in `AGENTS.md` or `.agents/` (or you notice stale guidance while reading them), you **SHOULD** rewrite/remove the stale text or call it out in your reply. Do **not** append feature lists or symbol catalogs that can drift.

## Scope and mental model

- **In-game accuracy first.** Formulas model what League actually calculates, verified in-game. When game data or docs are insufficient to be sure about a mechanic or edge case, do your best with what is known and ask the user to verify or gather concrete values in-game. Known margins of error live in [about.vue](packages/website/app/pages/about.vue).
- **Alpha scope.** Stats and basic attack damage for all champions' **passives**, items, **rune shards**, dragons, role quests, and effects. Non-passive abilities (QWER) are only implemented for champions listed in `IMPLEMENTED_CHAMPION_IDS` in [championLoader.ts](packages/core/src/specifics/championLoader.ts); rune paths are not implemented yet; full ability combos are out of scope (the results table's `custom total` covers summing rows). See [ROADMAP.md](ROADMAP.md) before assuming a missing system is a bug.
- **Data flow:** `scripts/updateData.ts` pulls Data Dragon / Community Dragon into `packages/data/files/*.json` -> `@lolcalc/core` turns it into `DamageSource` instances -> `@lolcalc/website` renders the UI.
- **Scoreboard mutates, results view.** Edits happen on scoreboard sources/targets; the results table evaluates each `(source, target)` column on cloned `isResultsCopy = true` targets via `applyEffectsFromTo`. Target-affecting toggles on a source are strictly one-way (target-side toggles are ignored even when flipped). Dedicated non-empty config elements override the same effect from the effects dialog.
- **Local-first answers.** If asked a build or mechanics question that can be answered by running `@lolcalc/core` or inspecting data locally, run it (see [scripts/agent/README.md](scripts/agent/README.md)) instead of suggesting external issues or PRs.

## Hard invariants

- **In-game test values:** Core stat, damage, and variable tests **MUST** assert concrete literal values confirmed from in-game observations (provided by the user or recorded in `packages/core/docs/observations/`). Agents **MUST NOT** fabricate or formula-compute expected test values, and **MUST NOT** mutate old patch fixtures to make tests pass.
- **Serialization contracts:** Saved URLs rely on append-only key indices in `AbilityType`, `VariableType`, `DRAGON_SPECIFICS`, and each champion's `setupData` return object, and permanent IDs in `EFFECT_STRINGIFY_IDS`. You **MUST NOT** reorder existing keys or reuse `RETIRED_EFFECT_STRINGIFY_IDS` without intentionally bumping `STATE_VERSION` in [useCalculatorState.ts](packages/website/app/composables/useCalculatorState.ts). Non-serialized `internalData` fields **MUST** be prefixed with `_`.
- **Module boundaries:** `packages/core/src/calculate/` **MUST NOT** runtime-import from `specifics/` (hits native ESM TDZ cycles on `HOOK_PRIORITIES`). Runtime code in `@lolcalc/website` and `@lolcalc/core` (outside `specifics/champion.ts` and `specifics/champion/index.ts`) **MUST NOT** value-import `specifics/champion.ts`, `specifics/champion/index.ts`, or individual `specifics/champion/<Id>.ts` files (breaks per-champion code splitting; use `import type` + `championLoader.ts`, or `specifics/champion/shared.ts`).
- **Reactivity cycles & clones:** `DamageSource.stats` **MUST NOT** depend on downstream computeds (`damageIOVars`, `computed.effects`). `isResultsCopy` clones bypass Vue reactivity (`_rev`-invalidated getters) - see [.agents/architecture.md](.agents/architecture.md) before mutating them.
- **Website styling:** Vue `<template>` markup **MUST NOT** contain UnoCSS utility classes (only icon classes like `i-ph:info` on `<Icon>`). Put styling in `<style>` blocks using `--at-apply`.
- **Generated data:** You **MUST NOT** hand-edit `packages/data/files/**/*.json`. Fix data issues in `scripts/updateData.ts` or specific hooks.
- **TypeScript & deps:** Node executes `.ts` natively (`erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`, `noUncheckedIndexedAccess`) and `pnpm-workspace.yaml` enforces `catalogMode: strict`. Formatting, imports, and TS rules are enforced by `pnpm check`.

## Read before touching an area

| Area                                                                       | Read first                                                                                                        |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DamageSource`, `isResultsCopy`, serialization, CI/release workflows       | [.agents/architecture.md](.agents/architecture.md)                                                                |
| Champion, item, effect, or dragon specifics                                | [.agents/specifics.md](.agents/specifics.md)                                                                      |
| `@lolcalc/website` UI, Vapor mode, config elements, styling, typecheck     | [.agents/website.md](.agents/website.md)                                                                          |
| Tests, patch fixtures, `updateData.ts`, and `scripts/agent/` tools         | [.agents/testing-and-data.md](.agents/testing-and-data.md), [scripts/agent/README.md](scripts/agent/README.md)    |
| General damage or heal/shield pipelines                                    | [damage.md](packages/core/docs/damage.md), [heal_shield.md](packages/core/docs/heal_shield.md)                    |
| Verified quirks for a specific champion or bespoke item                    | [special_mechanics.md](packages/core/docs/special_mechanics.md) (search/read only the relevant section on demand) |
| Designing/analyzing/folding in-game mechanics tests (`remaining_tests.md`) | [.agents/skills/game-mechanics-testing/SKILL.md](.agents/skills/game-mechanics-testing/SKILL.md)                  |

## Verifying

```sh
# Preferred check before finishing (~2-3s: test + lint + fmt:check + typecheck:packages)
pnpm check

# Fast single-file or filtered test iteration (Node built-in test runner)
node packages/core/test/damage/26.23.test.ts
pnpm test:core -- --test-name-pattern "Vladimir"

# Website typecheck and static build (when touching website-affecting files)
pnpm typecheck:website
pnpm --filter @lolcalc/website build
```

## Taste and conventions

- **Minimal dependencies:** Avoid adding libraries or general-purpose utility suites (like VueUse); write small, focused helpers tailored to `lolcalc`.
- **Cohesive files:** Large self-contained files (`DamageSource.ts`, `item.ts`, `effect.ts`) **MAY** stay unsplit unless asked or required for a concrete technical reason.
- **Functions & types:** Named functions **SHOULD** use classic `function name() {}` declarations over `const name = () => {}` (arrow functions are fine for callbacks, object properties/hooks, lexical `this`, or variables typed against an existing function type). New types/interfaces **SHOULD** use the `I` prefix (`T` for `typeof`-derived concrete types).
- **Comments:** Prefer block/JSDoc comments (`/* ... */` / `/** ... */`) over `//` line comments.
- **Formatting & commits:** Tabs, single quotes, semicolons, trailing commas, `printWidth: 240`, sorted imports (`.oxfmtrc.json`). `lint-staged` runs `oxlint --fix` and `oxfmt` on commit. Commits follow Conventional Commits (`changelogithub` generates release notes on `v*` tags).
- **Punctuation:** Comments, docs, and UI text **MUST NOT** use em dashes or en dashes; use standard ASCII punctuation (commas, colons, parentheses, periods, or hyphens `-`).
- **Mechanics docs:** `packages/core/docs/` **SHOULD** stay human-readable and strictly about game mechanics and in-game observations (no code or implementation details).
