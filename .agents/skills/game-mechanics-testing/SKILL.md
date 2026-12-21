---
name: game-mechanics-testing
description: Design in-game practice-tool test blocks in remaining_tests.md, analyze filled-in observations, implement verified mechanics and core tests, and fold completed blocks into packages/core/docs/. Use when testing a new League mechanic, passive, item, or multiplier interaction, or when processing completed test results.
---

# Game Mechanics Testing Workflow

End-to-end lifecycle for verifying League of Legends mechanics in-game and folding results into `lolcalc`.

`packages/core/docs/remaining_tests.md` is a **transient queue** of untested blocks: once all queued blocks are completed and folded, it should be left empty/finished until new interactions need testing.

## Phase 1: Design test blocks

1. Read [damage.md](../../../packages/core/docs/damage.md) and/or [heal_shield.md](../../../packages/core/docs/heal_shield.md) as relevant for pipeline rules so you do not re-test already-confirmed rules. When testing a specific champion, bespoke item, or related mechanic, search/read only the relevant `###` section(s) in [special_mechanics.md](../../../packages/core/docs/special_mechanics.md) on demand.
2. Inspect current game data for the champions/items/effects involved:
   ```sh
   node scripts/agent/inspectData.ts champ <ChampionId> [ability]
   node scripts/agent/inspectData.ts item <itemKeyOrId>
   ```
3. Add numbered test block(s) to [remaining_tests.md](../../../packages/core/docs/remaining_tests.md) (continuing the highest existing block number; group under Solo vs Multiplayer parts when both are needed):
   - Always start each block/sub-block with a **baseline** row (no extra multipliers, plain `0` armor / `0` MR / `1000` HP dummy).
   - Change **one variable at a time** so interactions (additive vs multiplicative, pre-resist vs post-resist, crit vs non-crit, Randuin's, IE, Shadowflame, etc.) are uniquely distinguishable.
   - Include fill-in blanks for champion level, base AD/AP, and relevant tooltip values whenever scaling matters.
   - For Shadowflame rows, specify `0` MR (so Shadowflame's flat magic pen does not shift MR) and `< 40%` HP.
   - Include `Screen`, `Last hit`, and `HP lost` columns where relevant (especially for Randuin's crits where dummy `Last hit` ignores Randuin's cut, or multi-instance procs that merge visually).
   - Keep instructions concise and practical to run in Practice Tool or a 2-player custom game.

## Phase 2: Analyze filled-in observations

1. Check every recorded row against existing formulas (you can use `py` or `node` for quick math checks, and `node scripts/agent/evalBuild.ts` to compare against what `@lolcalc/core` currently calculates).
2. Account for known display/rounding quirks documented in [damage.md](../../../packages/core/docs/damage.md) and [heal_shield.md](../../../packages/core/docs/heal_shield.md), plus the matching section in [special_mechanics.md](../../../packages/core/docs/special_mechanics.md) if the tested entity has custom popup or rounding notes (normal hit `floor`, crit/heal `round`, Randuin `Last hit`, merged HP regen ticks, `0 HP` dummy killing-blow ownership transfer).
3. Summarize the confirmed formula/behavior and flag any anomalies, typos, or still-ambiguous edge cases before writing code. If a key case is still ambiguous, ask the user for a small targeted follow-up test.

## Phase 3: Implement and add core tests

1. Read [.agents/specifics.md](../../specifics.md) and [.agents/testing-and-data.md](../../testing-and-data.md).
2. Implement the mechanic in `packages/core/src/` (and wire any configurable UI in `packages/website/` if applicable; see [.agents/website.md](../../website.md)). When a specific implements a non-obvious verified quirk, leave a brief inline comment linking to `packages/core/docs/special_mechanics.md#<anchor>` instead of duplicating the full writeup in code.
3. Populate the current patch fixture if needed:
   ```sh
   node scripts/updateTestFixture.ts <patch> -c <Champ>:<abilities> -i <items> -e <effects>
   ```
4. Add concrete in-game-verified tests in `packages/core/test/damage/` or `packages/core/test/variables/` using `{ floor, round }` assertions via `setupDamagePair` and `assert*Damage`. Never invent or formula-compute expected values; every assertion must trace back to the observed rows.
5. Run `pnpm check` (and `pnpm typecheck:website` if website files changed).

## Phase 4: Fold results and clean up `remaining_tests.md`

1. Update the concise rules and summary tables: general pipeline and system-wide category rules go into [damage.md](../../../packages/core/docs/damage.md) and/or [heal_shield.md](../../../packages/core/docs/heal_shield.md), while champion-specific and bespoke-item mechanics go into [special_mechanics.md](../../../packages/core/docs/special_mechanics.md) (alphabetical `###` subsections under `## Champions` / `## Items`). Keep all files in `packages/core/docs/` human-readable and strictly about game mechanics (no code or implementation details).
2. Append the raw observation tables (preserving observed numbers and footnotes verbatim, with patch noted) to [observations/damage.md](../../../packages/core/docs/observations/damage.md) and/or [observations/heal_shield.md](../../../packages/core/docs/observations/heal_shield.md). These docs serve as a readable record of test results for people who do not want to read test code.
3. Remove the folded block(s) from [remaining_tests.md](../../../packages/core/docs/remaining_tests.md). If no untested blocks remain, leave a short placeholder noting all queued tests have been folded until new interactions need testing.
