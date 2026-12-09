# Agent Helper Scripts

Scripts in this directory are **dedicated helper tools for AI agents** working on `lolcalc` (kept separate from `scripts/updateData.ts` and `scripts/updateTestFixture.ts` so `AGENTS.md` stays concise). Run them directly with Node from the repo root.

## `inspectData.ts`

Inspects generated game data (`@lolcalc/data`) - stats, `dataValues`, `itemCalculations` / `spellCalculations`, and `TEXT` - in a single call.

```sh
# Items: accepts ITEMS_BY_NAME key, numeric ID, or partial display name
node scripts/agent/inspectData.ts item hextechGunblade
node scripts/agent/inspectData.ts item 3146

# Champions: summary of stats + ability variable keys, or full details for one ability (p/passive/q/w/e/r)
node scripts/agent/inspectData.ts champ Chogath
node scripts/agent/inspectData.ts champ Chogath r

# Dragons: full dragon entry or stack / soul
node scripts/agent/inspectData.ts dragon Hextech
node scripts/agent/inspectData.ts dragon Hextech soul

# Effects: matches keys in EFFECTS or EffectObjectName
node scripts/agent/inspectData.ts effect summonerExhaust
node scripts/agent/inspectData.ts effect mandate
```

Pass `--json` to print compact JSON instead of `util.inspect`.

## `evalUrl.ts`

Parses a lolcalc URL (from the web app or a failing test's debug link, e.g. `http://localhost:3000/?v=1&src=...&tgt=...`), reconstructs the `DamageSource` source/target pairs with `isResultsCopy = true` and `applyEffectsFromTo`, and prints calculated values.

```sh
# Default sections: summary, stats, basicAttack, abilities, items, dragon
node scripts/agent/evalUrl.ts "http://localhost:3000/?v=1&src=...&tgt=..."

# Print only specific sections
# Available: summary, stats, statsAll, damageIO, basicAttack, abilities, items, dragon, effects, target
node scripts/agent/evalUrl.ts "<url>" --only summary,damageIO,basicAttack

# Pick arbitrary dot-paths on { source, target } (repeatable or comma-separated)
node scripts/agent/evalUrl.ts "<url>" --pick source.stats.value.variables,target.damageIOVars.value.taken

# Select specific source/target column indices when a URL has multiple src/tgt params (default: 0)
node scripts/agent/evalUrl.ts "<url>" --src 1 --tgt 0

# Raw JSON output
node scripts/agent/evalUrl.ts "<url>" --json
```

### Custom / One-Off Inspection

`evalUrl.ts` exports `loadUrlState(urlOrQuery)` so you don't need to rewrite URL parsing or `DamageSource` setup boilerplate when inspecting fields not covered by the flags - either import it from a quick `node --input-type=module -e` one-liner or run a temporary modified copy suited to the task:

```sh
node --input-type=module -e "
import { loadUrlState } from './scripts/agent/evalUrl.ts';
const { getPair } = await loadUrlState('<url>');
const { source, target } = await getPair(0, 0);
console.log(source.stats.value.variables, target.appliedEffects.value.map((e) => [e.abilityId.id, e.data.value]));
"
```

## `evalBuild.ts`

Constructs a `DamageSource` directly from readable CLI flags (optionally pinned to a patch fixture in `packages/core/test/fixtures/`) and prints stats, calculated variables, or arbitrary dot-paths across one or more HP values. Useful for checking Practice Tool numbers or testing hypothetical builds without crafting a serialized URL or `node -e` boilerplate.

```sh
# Evaluate a build across multiple HP values
node scripts/agent/evalBuild.ts --champ Belveth --level 18 --r 3 --resource 1 --items overlordsBloodmail,bloodthirster --shards adaptive,adaptive,tenacity --hp full,294

# With role quest, dragon stacks (supports *N), and dragon data
node scripts/agent/evalBuild.ts --champ Belveth --level 18 --r 3 --resource 1 --items riftmaker,rabadon,overlordsBloodmail,swiftmarch --shards adaptive,adaptive,health --role mid --dragons Cloud*2 --dragon-data isOOC=1 --hp full,870

# Against a pinned older patch fixture, picking specific fields
node scripts/agent/evalBuild.ts --fixture 26.18.1 --champ Belveth --level 18 --r 3 --resource 1 --items overlordsBloodmail --hp full,1115 --pick maxHealth.value,computed.formattedStatTotals.value,stats.value.variables

# Print specific sections (default: summary,formattedStats,meta)
# Available: summary, formattedStats, stats, statsAll, variables, debug, meta, abilities, items, url
node scripts/agent/evalBuild.ts --champ Belveth --level 18 --r 3 --resource 1 --items swiftmarch --role mid --only formattedStats,variables,url
```

`evalBuild.ts` also exports `buildDamageSource(options)` for programmatic one-off checks, syncing `currentHealth` to `maxHealth` after initialization so fractional max HP values don't trigger missing-health passives by accident.
