# Website (`@lolcalc/website`)

`@lolcalc/website` is a Nuxt 4 (`compatibilityVersion: 5`) + Vue 3.6 Vapor + UnoCSS (`presetWind4`, `presetIcons`) + LightningCSS app.

## Vue 3.6 Vapor mode & styling

- Components **SHOULD** use `<script setup vapor lang="ts">`. `app/app.vue` and `app/pages/*.vue` remain non-vapor.
- Vue `<template>` markup **MUST NOT** contain UnoCSS utility classes. Write regular CSS inside `<style>` blocks using `--at-apply` and respect the declared cascade (`@layer base, page, utilities, components, overrides;`).
- The only utility-like classes allowed in `<template>` are icon names (e.g. `i-ph:info`) on `<Icon>`.
- `modules/fluid-variables.ts` scans `.vue` and `.css` files for `--fluid-[fX-]A-B[-tY]` and `--vfluid-...` and generates responsive `clamp()` custom properties automatically.

## Config UI wiring

- Declarative config controls live in `app/components/{Champion,Item,Dragon,Effect}/index.ts`, built with typed descriptor helpers in [app/utils/component.ts](packages/website/app/utils/component.ts) (`booleanConfigEl`, `numberConfigEl`, `progressConfigEl`, `enumConfigEl`) and rendered by the Vapor wrapper `app/components/Calculator/ConfigEl/CalculatorConfigEl.vue` (delegating to `ConfigEl/*`), plus custom Vue components for complex cases.
- Check `app/utils/component.ts`, `CalculatorConfigEl.vue`, and `ConfigEl/*` before wiring a new prop (like tooltips or snapshot refresh), because config helpers were extended on demand and do not all support the exact same props.
- In `app/components/Champion/index.ts`, define configs inside `defineChampionConfigEls` using `(id, Champ) => ...` callbacks (or bare custom SFCs); never value-import `CHAMPION_SPECIFICS`, so per-champion code splitting stays intact.
- Effects registered in `EFFECT_SPECIFICS` + `EFFECTS_META` (champion, item, dragon, and standalone) auto-generate their UI controls in `app/components/Effect/index.ts`.

## State, persistence, and game text tags

- Calculator state, URL/session persistence (`STATE_VERSION`), and custom result sections (`stats`, `basicAttack`, `customTotal`, `customValue`) live in [app/composables/useCalculatorState.ts](packages/website/app/composables/useCalculatorState.ts).
- State restores in **both** `app/app.vue` (initial route query) and `CalculatorResultsTable.vue` (between-page navigation). Custom total rows must be restored after saved sections have been hydrated.
- `packages/website/external.ts` exports `KNOWN_GAME_DESCRIPTION_TAGS`, which is consumed by `scripts/updateData.ts` to flag unknown HTML tags in Riot descriptions.

## Typechecking & building

- `pnpm typecheck:website` (`nuxt typecheck` via `vue-tsc` + `tsgo`) currently emits known false-positive template errors (`Cannot find name`, implicit `any`) on large `<script setup vapor>` components (notably `LolItemShop.vue`, `CalculatorScoreboardItem.vue`, `LolItemDescription.vue`, `ChampionApheliosAbilities.vue`, `CalculatorScoreboard.vue`).
- Filter `pnpm typecheck:website` diagnostics to the files you touched and judge whether each error is real; prefer `cclsp` `get_diagnostics` on edited `.vue` files for cleaner per-file signal.
- Run `pnpm --filter @lolcalc/website build` (alias for `nuxt generate`) when verifying website bundles or code splitting.
