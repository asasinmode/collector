# roadmap

This file is basically a to-do list of everything I thought might be cool to add. There is no timeline for any of these, mostly for keeping track. For things that are currently being worked on/are planned to be implemented first, check the [roadmap section on the about page](https://lolcalc.app/about#roadmap).

Most of the features listed here aren't set in stone and may be discarded. If you'd like to suggest a feature, feel free to contact me/open a [discussion on github](https://github.com/asasinmode/lolcalc/discussions). Make sure it's not already listed here/mentioned on the [lolcalc about page](https://lolcalc.app/about#roadmap).

## finish alpha

### before submitting to riot

- [ ] damage multipliers
  - [ ] warwick heal mult calculates off of multed/non multed dmg?
  - [ ] actualizer
    - [ ] separate in/out going heal & shield
    - [ ] item damage? says only ability
  - [ ] tests for rests of the documented dmg mult blocks, update `implemented_basic_attack_things` list
  - [ ] dmg mults document hextech/infernal soul tests
  - [ ] dmg mults document item dmg actualizer and shojin. Actualizer works on gunblade, profane/ravenous hydra, rocketbelt, shojin doesn't.
- [ ] guide/about page
  - [ ] guide/about add subheadings to toc
  - [ ] finish ui guide
  - [ ] more examples (corki crit/bruiser, ivern on hit with mults); example screenshots of in-game + lolcalc results
  - [ ] add screenshots
  - [ ] readme screenshots
  - [ ] heal values shown on top of character can lie? 16.16 amumu redemption/visage/immortal path screen?
  - [ ] guide page damage numbers in game (how they round), verifying results section with test setup?
- [ ] readme.md
- [ ] submit feedback on page / report issues
  - [ ] rust wasm cloudflare worker server
  - [ ] github issue template
  - [ ] champion stats/damage is off (make sure to check no passives, runes, and so on...)
  - [ ] update contributing.md with rust package
- [ ] cleanup git history
- [ ] check if .md links work
- [ ] start doing releases

### after submitting

- [ ] auto attack modifiers (on hit, passives, etc.)
- [ ] update about page roadmap removing the alpha things
- [ ] service worker cache lolcalc files too
- [ ] PWA
- [ ] move to lolcalc.app
- [ ] build github actions CI/CD
- [ ] crit modifying passives (senna jhin) damage mults doc
- [ ] example images
- [ ] vladimir hemoplague effect
- [ ] kayn passive
- [ ] gragas, katarina, sion, volibear, vel'koz, pantheon, irelia, gangplank ability vars
- [ ] update wiki dmg modifiers article
- [ ] remaining dmg mults + jinx Q, draven Q, cait headshot, warwick and malzahar (or other "tick" damages) fizz passive/amumu E interaction
- [ ] update [wiki damage modifier article](https://wiki.leagueoflegends.com/en-us/Damage_modifier/)
- [ ] rework effect specifics static champion specifics imports to avoid having to list them in `championLoader`
- [ ] do performance improvements on website and cleanup the ones done for core. "public" facing api can be changed, do not do unintuitive stuff like `_buildLazyConfig`, it's okay to move stuff around

## finish beta (first release)

With these done, `v1.0.0` will release and the beta will end.

- [ ] champion abilities
  - [ ] cooldown/resource cost in tooltip (also aphelios' cooldown shows range X-Y when shift), `mSpell.{210f9ec0}` instead of `mSpell.mana`? Maybe passives can have cd? Check gragas
  - [ ] extendedVariable values, resolve cooldown & cost
  - [ ] `updateData` script report unknown CD/cost
  - [ ] aphelios abilities
- [ ] keyboard navigation
  - [ ] somehow right clicks, like clearing selects/removing items
  - [ ] show hover tooltips when navigated to with keyboard
  - [ ] skip links around busy areas (scoreboard, item shop?, results)
- [ ] check with screenreader (check if tooltips are read when navigated to even when not visible)

## definitely not planned ATM

- combos, like full damage of a `Q + W + aa + aa + R`. Most likely will not be implemented, they are out of the scope for this project
- [nemesis quests](https://wiki.leagueoflegends.com/en-us/Nemesis_Quest). Might be implemented but not before anything below

## on hold until League of Legends: New Dawn

With Riot's announcement and teasers of the changes in the update coming in 2027, these features won't be worked on until
they are fully released

- [ ] [rune paths](https://raw.communitydragon.org/15.24/plugins/rcp-be-lol-game-data/global/default/v1/perks.json) [or](https://raw.communitydragon.org/15.24/game/perks.cdtb.bin.json)
  - [ ] choose shield source to get shield bash value for
  - [ ] comet & electrocute [adaptive damage](https://wiki.leagueoflegends.com/en-us/Adaptive_force#Adaptive_damage)
  - [ ] components for stuff like manaflow band or precision legends for setting values
  - [ ] results section, hover tooltip, extract variables

## future features

No clear timeline on any of these and order is random, more of a to-do list.

### game/feature related

- [ ] graph results in style of post game ones, table data but graph?
- [ ] configuration "profiles" in local storage (multiple saved configurations), when loading new shared config, put it in new profile? maybe future feature
- [ ] Amumu/Kayn/Muramana passives (anything that works for basic attacks only ATM) on abilities, results something like `80 (<magicdamage>+12</magicdamage>)`? Not sure about this one, muramana can already by done by just custom totaling variable value + its variable
- [ ] aps (ability damage per second) - champions scaling with AH/AP/AD
- [ ] more custom/other effects - root, silence, any needed
- [ ] [item haste](https://wiki.leagueoflegends.com/en-us/Haste#Item_haste) & affect displayed item cooldowns
- [ ] extracting champions and items from screenshots
- [ ] translations, kr/cn first
- [ ] baron buff (red/blue?)
- [ ] per patch versions = see stats/features from older patches
- [ ] item shop champion specific consumables like gp ult
- [ ] item shop consumables panel
- [ ] elixir effects (bring back in updateData)
- [ ] detect invalid ability levels

### code upgrades/refactors

- [ ] explicit calculation formulas you can look at
- [ ] color blind mode
- [ ] kind of data driven champion/item components? Parse specifics in util, based on that create components like effects are

## more future features

Stuff I vaguely thought about but is definitely not being prioritized before the first future features.

- [ ] overriding stats like target dummy
- [ ] aram
  - item overrides - `DataValuesModeOverride`
  - partial map code removed shortly after `986acda`;
- [ ] creating a screenshot? [getDisplayMedia](https://github.com/webrtc/samples/tree/gh-pages/src/content/getusermedia/getdisplaymedia)
- [ ] alternative mode of configuration, step by step choose champion -> runes -> items -> level...

## misc pages

Additional, dedicated pages I'd like to add

- [ ] migrate & update [senna souls](https://asasinmode.github.io/lolmode/champions/senna-souls.html)
- [ ] wave gold/xp at minute
- [ ] champion & build guess recaptcha
- [ ] chess like puzzles, guess from screenshot what to do, choose option
- [ ] scorch vs gathering storm damage comparison, pick champion, show 10, 20, 30... minutes
- [ ] ad/ap damage needed to kill melee/cannon/ranged minion over game time

Maybe [nuxt multiapp](https://nuxt.com/docs/4.x/guide/going-further/features#multiapp) would be appropriate
