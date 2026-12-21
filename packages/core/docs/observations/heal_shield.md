# Heal and Shield Test Observations

Raw in-game practice-tool and custom-game observations backing [heal_shield.md](../heal_shield.md) and [special_mechanics.md](../special_mechanics.md). Automated tests covering these blocks live in [test/variables](../../test/variables) and [test/damage](../../test/damage).

Damage-only observations live in [damage.md](damage.md).

## Test Results

### Block 9: Actualizer and Heal Multipliers (Patch 26.24)

All rows used `2x` adaptive force (`+18 AP`) + `1x` flat HP (`+65 HP`) rune shards. Where two screen values are listed, the higher one includes a merged HP regen tick.

#### 9A: Nami W Self-Heal and Stacking

Level 18 Nami, rank 5 W (`155 + 40% AP`). `9A-0` to `9A-7` have `108 AP` (`198.2` raw heal, `+16.5%` Actualizer). `9A-8` to `9A-14` have completed mid quest (`+8% AP` -> `116.64 AP`, `201.66` raw heal); `9A-14` adds Sapphire Crystal (`+300` mana -> `+18%` Actualizer).

| Step  | Setup                                                          | Raw    | Green heal |
| ----- | -------------------------------------------------------------- | ------ | ---------- |
| 9A-0  | Actualizer (inactive)                                          | 198.2  | 198        |
| 9A-1  | Actualizer (active)                                            | 198.2  | 231        |
| 9A-2  | Actualizer (inactive) + Forbidden Idol (`+8%` HSP)             | 198.2  | 214        |
| 9A-3  | Actualizer (active) + Forbidden Idol                           | 198.2  | 249, 251   |
| 9A-4  | Actualizer (inactive) + Spirit Visage (`+25%`)                 | 198.2  | 248        |
| 9A-5  | Actualizer (active) + Spirit Visage                            | 198.2  | 289        |
| 9A-6  | Actualizer (inactive) + Forbidden Idol + Spirit Visage         | 198.2  | 268        |
| 9A-7  | Actualizer (active) + Forbidden Idol + Spirit Visage           | 198.2  | 312        |
| 9A-8  | Actualizer (inactive) + Immortal Path (`> 50%` HP)             | 201.66 | 202        |
| 9A-9  | Actualizer (inactive) + Immortal Path (`< 50%` HP, `+12%`)     | 201.66 | 226        |
| 9A-10 | Actualizer (active) + Immortal Path (`> 50%` HP)               | 201.66 | 235        |
| 9A-11 | Actualizer (active) + Immortal Path (`< 50%` HP)               | 201.66 | 263        |
| 9A-12 | Actualizer (inactive) + Immortal Path + SV + Idol (`< 50%` HP) | 201.66 | 305, 309   |
| 9A-13 | Actualizer (active) + Immortal Path + SV + Idol (`< 50%` HP)   | 201.66 | 355        |
| 9A-14 | Actualizer (active) + Sapphire Crystal (`+300` mana, mid)      | 201.66 | 238, 239   |

#### 9B: Non-Empowered Vladimir Q (Manaless)

Level 18 Vladimir, rank 5 Q (`40 + 35% AP`). Actualizer active is grayed out and unusable (tooltip displays `15.0%`). Passive converts bonus HP (`65` base, `465` with Spirit Visage) to AP (`110.17 AP` -> `78.56` raw heal; `123.5 AP` with SV -> `83.23` raw heal).

| Step | Setup                                                  | Raw   | Green heal |
| ---- | ------------------------------------------------------ | ----- | ---------- |
| 9B-0 | Actualizer (unusable)                                  | 78.56 | 79, 80     |
| 9B-1 | Actualizer (unusable) + Spirit Visage                  | 83.23 | 104, 108   |
| 9B-2 | Actualizer (unusable) + Forbidden Idol                 | 78.56 | 85, 87     |
| 9B-3 | Actualizer (unusable) + Forbidden Idol + Spirit Visage | 83.23 | 112, 117   |

#### 9C: Briar E Self-Heal (Manaless + Briar Passive)

Level 18 Briar, rank 5 E (`5%` current HP cast cost, heals `16%` max HP over 5 ticks of `3.2%`). Actualizer active is grayed out and unusable (tooltip displays `15.0%`). Zero HP regen -> zero variance across repeated trials.

| Step | Setup                                                  | HP before -> after (Max HP) | Green heal ticks       |
| ---- | ------------------------------------------------------ | --------------------------- | ---------------------- |
| 9C-0 | Actualizer (unusable)                                  | 982 -> 1381 (2305)          | 43, 91, 90, 88, 87     |
| 9C-1 | Actualizer (unusable) + Spirit Visage                  | 1382 -> 1948 (2705)         | 62, 129, 127, 125, 123 |
| 9C-2 | Actualizer (unusable) + Forbidden Idol                 | 982 -> 1416 (2305)          | 50, 98, 97, 95, 94     |
| 9C-3 | Actualizer (unusable) + Spirit Visage + Forbidden Idol | 1254 -> 1885 (2705)         | 81, 141, 139, 136, 134 |

Follow-up with **Immortal Path** (`cd + ms + tenacity` shards, `2240` base max HP, `2640` with Spirit Visage; all rows below `50%` HP throughout E):

| Step | Setup                                | HP before -> after (Max HP) |
| ---- | ------------------------------------ | --------------------------- |
| 9C-4 | (none)                               | 444 -> 885 (2240)           |
| 9C-5 | Spirit Visage                        | 372 -> 1042 (2640)          |
| 9C-6 | Forbidden Idol                       | 444 -> 921 (2240)           |
| 9C-7 | Immortal Path (`< 50%` HP)           | 444 -> 939 (2240)           |
| 9C-8 | Immortal Path + Spirit Visage + Idol | 372 -> 1181 (2640)          |

---

### Block 10: Warwick Passive Damage and Heal (Patch 26.24)

Level 18 Warwick (`107.5` base AD, HUD displays `108`; no AP/HP shards). Passive: `55 + 15% bonus AD + 10% AP` magic on-hit; heals for `100%` of passive damage below `50%` HP and `250%` below `25%` HP. Where two green heal values are listed, the higher one includes a merged HP regen tick (`+1.675` base, `+4.19` with Spirit Visage).

#### 10A: Passive Damage and Heal vs Multipliers and Resists

In `10A-3` and `10A-4`, fully stacked Haunting Guise + Riftmaker (`111` AP -> `66.1` raw passive, `+14%` dmg) also grants `10%` melee omnivamp on both physical AA and passive magic damage (`+19.79` in `10A-3`, `+9.90` in `10A-4`). In `10A-8` and `10A-9`, Shojin (`+45` AD -> `61.75` raw passive, `+12%` at 4 stacks) boosts Warwick's passive on-hit damage.

| Step  | Warwick HP | Attacker items / state                   | Dummy                      | Raw passive | Screen                   | Green heal |
| ----- | ---------- | ---------------------------------------- | -------------------------- | ----------- | ------------------------ | ---------- |
| 10A-0 | `< 50%` HP | (none)                                   | plain (`0` MR)             | 55          | 107 phys + 55 magic      | 55         |
| 10A-1 | `< 25%` HP | (none)                                   | plain (`0` MR)             | 55          | 107 phys + 55 magic      | 137, 138   |
| 10A-2 | `< 50%` HP | (none)                                   | `100` armor & MR           | 55          | 53 phys + 27 magic       | 28         |
| 10A-3 | `< 50%` HP | Haunting Guise + Riftmaker fully stacked | plain (`0` MR)             | 66.1        | 122 phys + 75 magic      | 95, 97     |
| 10A-4 | `< 25%` HP | Haunting Guise + Riftmaker fully stacked | `100` armor & MR           | 66.1        | 61 phys + 37 magic       | 104, 106   |
| 10A-5 | `< 50%` HP | Abyssal Mask (active, `+12%`)            | plain (`0` MR)             | 55          | 107 phys + 61 magic      | 62, 63     |
| 10A-6 | `< 50%` HP | Shadowflame                              | plain (`0` MR, `< 40%` HP) | 66          | 107 phys + 79 magic      | 79, 81     |
| 10A-7 | `< 50%` HP | (none)                                   | Celestial (active, `-35%`) | 55          | 69 phys + 35 magic (-38) | 36         |
| 10A-8 | `< 50%` HP | Shojin 4 stacks (`+12%`)                 | plain (`0` MR)             | 61.75       | 152 phys + 69 magic      | 69, 71     |
| 10A-9 | `< 50%` HP | Shojin 4 stacks + Spirit Visage (`+25%`) | plain (`0` MR)             | 61.75       | 152 phys + 69 magic      | 86, 91     |

#### 10B: Heal Multipliers on Warwick Passive Heal

Plain dummy (`0` MR), Warwick below `50%` HP (`25%` to `50%`, except `10B-6` below `25%` HP). Actualizer active (`+16.5%`) does **not** boost passive magic damage (`64` in `10B-3`/`10B-4`, `72` in `10B-8`), but does multiply the resulting heal.

| Step  | Attacker items / state                                                              | Raw passive | Screen              | Green heal |
| ----- | ----------------------------------------------------------------------------------- | ----------- | ------------------- | ---------- |
| 10B-0 | Spirit Visage (`+25%`)                                                              | 55          | 107 phys + 55 magic | 69, 73     |
| 10B-1 | Forbidden Idol (`+8%` HSP)                                                          | 55          | 107 phys + 55 magic | 59, 61     |
| 10B-2 | Actualizer (inactive)                                                               | 64          | 107 phys + 64 magic | 64, 66     |
| 10B-3 | Actualizer (active)                                                                 | 64          | 107 phys + 64 magic | 75, 76     |
| 10B-4 | Actualizer (active) + Spirit Visage + Forbidden Idol                                | 64          | 107 phys + 64 magic | 101, 105   |
| 10B-5 | Chemtech Soul (`< 50%` HP, `+13%` dmg dealt)                                        | 55          | 121 phys + 62 magic | 62, 64     |
| 10B-6 | Chemtech Soul (`< 25%` HP, `+13%` dmg dealt)                                        | 55          | 121 phys + 62 magic | 155, 157   |
| 10B-7 | Chemtech Soul + Actualizer (inactive) + Spirit Visage + Forbidden Idol (`< 50%` HP) | 64          | 121 phys + 72 magic | 98, 102    |
| 10B-8 | Chemtech Soul + Actualizer (active) + Spirit Visage + Forbidden Idol (`< 50%` HP)   | 64          | 121 phys + 72 magic | 114, 118   |

---

### Block M6: Outgoing/Incoming Heals and Briar Passive (Multiplayer, Patch 26.24)

Level 18 Nami (`2x` adaptive + `1x` flat HP shards, rank 5 W: `162.2` raw bare, `198.2` with Actualizer, `201.66` with Actualizer + mid quest) healing an ally. Where two green heal values are listed, the higher one includes a merged HP regen tick on K'Sante (`+2.65` base, `+6.63` with Spirit Visage).

#### M6A: Outgoing vs Incoming Heals (Nami W -> Level 18 K'Sante)

| Step   | Nami (caster) items / state                                   | K'Sante (receiver) items / state     | Green heal |
| ------ | ------------------------------------------------------------- | ------------------------------------ | ---------- |
| M6-0   | Actualizer (inactive)                                         | (none)                               | 198        |
| M6-1   | Actualizer (active)                                           | (none)                               | 231, 234   |
| M6-2   | Actualizer (inactive) + Forbidden Idol (`+8%` HSP)            | (none)                               | 214        |
| M6-3   | Actualizer (active) + Forbidden Idol (`+8%` HSP)              | (none)                               | 249        |
| M6-4   | Actualizer (inactive) + Spirit Visage (`+25%`)                | (none)                               | 198        |
| M6-5   | Actualizer (active) + Spirit Visage (`+25%`)                  | (none)                               | 231        |
| M6-6   | (none)                                                        | Actualizer (active) + Forbidden Idol | 162, 165   |
| M6-7a  | (none)                                                        | Forbidden Idol                       | 162, 165   |
| M6-7b  | Actualizer (inactive)                                         | Spirit Visage (`+25%`)               | 248        |
| M6-7c  | Actualizer (active)                                           | Spirit Visage (`+25%`)               | 289        |
| M6-8   | Actualizer (inactive) + Immortal Path (mid quest, `< 50%` HP) | Spirit Visage (`+25%`)               | 252, 259   |
| M6-9a  | Actualizer (inactive)                                         | Immortal Path (mid, `< 50%` HP)      | 222        |
| M6-9b  | Actualizer (active)                                           | Immortal Path (mid, `< 50%` HP)      | 259, 262   |
| M6-10a | Actualizer (inactive, mid quest)                              | (none)                               | 202        |
| M6-10b | Actualizer (active, mid quest)                                | (none)                               | 235*       |
| M6-10c | Actualizer (active, mid quest)                                | Grievous Wounds (`-40%`)             | 141, 144   |
| M6-10d | Actualizer (inactive, mid quest)                              | Grievous Wounds (`-40%`)             | 121, 125   |

_\*In `M6-10b`, the single captured popup was `238` (`234.93 + 2.65` HP regen tick); `M6-10c` (`234.93 x 0.60 = 140.96 -> 141`) confirms `235` unmerged._

#### M6B: Nami W -> Low-HP Briar and Briar Self-Cast Mikael's Blessing

Level 18 Briar (`attack speed + ms + tenacity` shards, `0` HP regen, `2240` base HP). Ally heals from Nami W are unaffected by Briar's passive; self-cast Mikael's Blessing (`250` base heal at lvl 18, `+250` HP, `+12%` HSP) scales with Briar's passive (`250 x 1.12 x (1 + BriarPassive)`).

| Step  | Nami (caster) items / state | Briar (receiver) items / state                  | Briar HP / Max HP | Green heal |
| ----- | --------------------------- | ----------------------------------------------- | ----------------- | ---------- |
| M6-19 | Actualizer (inactive)       | (none)                                          | 317 / 2240        | 198        |
| M6-20 | Actualizer (active)         | (none)                                          | 746 / 2240        | 231        |
| M6-21 | Actualizer (active)         | Spirit Visage (`+25%`)                          | 1020 / 2640       | 289        |
| M6-22 | Actualizer (active)         | Immortal Path (mid, `< 50%` HP)                 | 499 / 2240        | 259        |
| M6-23 | Actualizer (active)         | Spirit Visage + Immortal Path (mid, `< 50%` HP) | 785 / 2640        | 323        |
| M6-24 | (none)                      | Mikael's Blessing (self-cast, lvl 18)           | 290 / 2490        | 394        |
| M6-25 | (none)                      | Mikael's Blessing (self-cast, lvl 18)           | 685 / 2490        | 374        |
| M6-26 | (none)                      | Mikael's Blessing (self-cast, lvl 18)           | 1059 / 2490       | 354        |
| M6-27 | (none)                      | Mikael's Blessing (self-cast, lvl 18)           | 1413 / 2490       | 336        |
