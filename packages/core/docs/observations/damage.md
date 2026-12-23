# Damage Test Observations

Raw in-game practice-tool and custom-game observations backing [damage.md](../damage.md) and [special_mechanics.md](../special_mechanics.md). Automated tests covering these blocks live in [test/damage](../../test/damage) and [test/variables](../../test/variables).

Heal and shield observations (Blocks 9, 10, and M6, including Warwick passive damage + heal) live in [heal_shield.md](heal_shield.md).

## Reading the Test Tables

- **Hit:** `AA` = basic attack, `Ab` = ability (specified per block).
- **Raw:** expected damage before multipliers (AD for `AA`, `2x` or `2.3x` AD for crits (unless champion specifies different crit damage multiplier), tooltip total for abilities, base `45` magic for Wit's End).
- **Screen / White / Last hit:** floating damage on screen, negative white reduction popup(s), and dummy "last hit" readout. `HP lost` is included where recorded.
- Plain target dummies have `0` armor, `0` MR, and `1000` max HP unless noted. Dummies can have armor and magic resists added in increments of `10` and max HP in increments of `100`. These added stats count as bonus. For example, `1500` HP added with this would max the LDR mult.

---

---

## Test Results

### Block 0: Rounding Baseline

Level 18 Ezreal (`123.75` base AD), `Q` = rank 5 E (`280 + 60% bonus AD + 75% AP`), `R` = rank 1 R (`350 + 110% bonus AD + 120% AP`). Plain dummy, no multipliers (items swapped between rows to vary raw damage).

| Step | Hit | Raw    | HP lost | Last hit |
| ---- | --- | ------ | ------- | -------- |
| 0.1  | AA  | 123.75 | 123     | 124      |
| 0.2  | AA  | 137.75 | 137     | 138      |
| 0.3  | AA  | 162.75 | 162     | 163      |
| 0.4  | AA  | 178.75 | 178     | 179      |
| 0.5  | Q   | 280    | 280     | 280      |
| 0.6  | Q   | 288.4  | 288     | 288      |
| 0.7  | Q   | 303.4  | 303     | 303      |
| 0.8  | R   | 350    | 350     | 350      |
| 0.9  | R   | 365.4  | 365     | 365      |
| 0.10 | R   | 392.9  | 392     | 393      |

---

### Block 1: Attacker Damage Boosts

Level 18 Ezreal (`123.75` base AD) with Immortal Path. `Q` = rank 5 E, `R` = rank 1 R. Plain dummy. Each ladder adds one item per step (cumulative) at full strength.

#### 1A: AP Ladder

| Step | Added            | Hit | Raw    | HP lost | Last hit |
| ---- | ---------------- | --- | ------ | ------- | -------- |
| 1A-0 | (none)           | AA  | 123.75 | 128     | 129      |
| 1A-0 | (none)           | Q   | 280    | 291     | 291      |
| 1A-0 | (none)           | R   | 350    | 364     | 364      |
| 1A-1 | + Riftmaker      | AA  | 123.75 | 138     | 139      |
| 1A-1 | + Riftmaker      | Q   | 342.37 | 383     | 383      |
| 1A-1 | + Riftmaker      | R   | 449.79 | 503     | 504      |
| 1A-2 | + Liandry        | AA  | 123.75 | 146     | 146      |
| 1A-2 | + Liandry        | Q   | 395.83 | 467     | 467      |
| 1A-2 | + Liandry        | R   | 535.33 | 631     | 632      |
| 1A-3 | + Haunting Guise | AA  | 123.75 | 153     | 153      |
| 1A-3 | + Haunting Guise | Q   | 423.37 | 524     | 524      |
| 1A-3 | + Haunting Guise | R   | 579.39 | 718     | 718      |

#### 1B: AD Ladder

Equipped with a `+25 AD` item (`+27 AD` after Immortal Path) throughout.

| Step | Added       | Hit | Raw    | HP lost | Last hit |
| ---- | ----------- | --- | ------ | ------- | -------- |
| 1B-0 | (none)      | AA  | 150.75 | 156     | 157      |
| 1B-0 | (none)      | Q   | 296.2  | 308     | 308      |
| 1B-0 | (none)      | R   | 379.7  | 394     | 395      |
| 1B-1 | + Shojin    | AA  | 199.35 | 207     | 207      |
| 1B-1 | + Shojin    | Q   | 325.36 | 377     | 377      |
| 1B-1 | + Shojin    | R   | 433.16 | 502     | 502      |
| 1B-2 | + LDR       | AA  | 237.15 | 282     | 282      |
| 1B-2 | + LDR       | Q   | 348.04 | 455     | 456      |
| 1B-2 | + LDR       | R   | 474.74 | 621     | 622      |
| 1B-3 | + Hexoptics | AA  | 296.55 | 388     | 388      |
| 1B-3 | + Hexoptics | Q   | 383.68 | 502     | 503      |
| 1B-3 | + Hexoptics | R   | 540.08 | 707     | 708      |

#### 1C: Active Effects and Chemtech Soul

Horizon stays active for `1C-2` and `1C-3`. In `1C-3`, Chemtech Soul replaces Immortal Path, and the `13.2 AP` mid-quest bonus is inactive.

| Step | Added           | Hit | Raw    | HP lost | Last hit |
| ---- | --------------- | --- | ------ | ------- | -------- |
| 1C-0 | (none)          | AA  | 123.75 | 128     | 129      |
| 1C-0 | (none)          | Q   | 280    | 291     | 291      |
| 1C-1 | + Horizon       | AA  | 123.75 | 141     | 141      |
| 1C-1 | + Horizon       | Q   | 340.75 | 388     | 388      |
| 1C-2 | + Actualizer    | AA  | 123.75 | 141     | 141      |
| 1C-2 | + Actualizer    | Q   | 413.65 | 539     | 540      |
| 1C-3 | + Chemtech Soul | AA  | 123.75 | 152     | 152      |
| 1C-3 | + Chemtech Soul | Q   | 403.75 | 563     | 563      |

#### 1E: Hexoptics Check

Same setup as `1B-3` without the `+25 AD` item, plus Horizon active (`+29%` boost total: Immortal Path + LDR + Horizon).

| Step | Setup                           | Hit | Raw                    | Screen              | HP lost | Last hit |
| ---- | ------------------------------- | --- | ---------------------- | ------------------- | ------- | -------- |
| 1E-1 | + Hexoptics                     | AA  | 269.55                 |                     | 382     | 382      |
| 1E-2 | Without Hexoptics               | AA  | 210.15                 |                     | 271     | 271      |
| 1E-3 | + Hexoptics + magic on-hit (45) | AA  | 269.55 phys + 45 magic | 382 phys + 58 magic | 440     | 441      |

---

### Block 2: Target Amplifiers

Neeko with support quest, LDR + Hexoptics + Horizon (`+25%` boost total, plus `x 1.10` Hexoptics on AA). `Ab` = Neeko E. Dummy holds Heartsteel + Titanic Hydra (full-strength LDR). Mandate's AP raises `Ab` raw damage from `2-1` onward.

| Step | Added items                   | Hit | Raw    | HP lost | Screen                 | Last hit |
| ---- | ----------------------------- | --- | ------ | ------- | ---------------------- | -------- |
| 2-0  | (none)                        | AA  | 180.5  | 248     |                        | 248      |
| 2-0  | (none)                        | Ab  | 268.75 | 335     |                        | 336      |
| 2-1  | Mandate                       | AA  | 180.5  | 265     |                        | 266      |
| 2-1  | Mandate                       | Ab  | 307.75 | 411     |                        | 412      |
| 2-2  | Mandate + Bloodsong           | AA  | 180.5  | 279     | 278 phys (+13 yellow)  | 279      |
| 2-2  | Mandate + Bloodsong           | Ab  | 307.75 | 432     | 432 magic (+20 yellow) | 432      |
| 2-3  | Mandate + Bloodsong + Abyssal | AA  | 180.5  | 279     |                        | 279      |
| 2-3  | Mandate + Bloodsong + Abyssal | Ab  | 307.75 | 484     | 484 magic (+23 yellow) | 484      |
| 2-5  | Bloodsong                     | AA  | 180.5  | 260     | 260 phys (+12 yellow)  | 261      |
| 2-6  | Bloodsong                     | Ab  | 268.75 | 352     | 352 magic (+16 yellow) | 353      |
| 2-7  | Abyssal                       | Ab  | 268.75 | 376     |                        | 376      |

---

### Block 3: Steelcaps and Celestial on Basic Attacks

Level 18 Neeko (`90.5` base AD), no damage boosts. `Ab` = rank 5 E (`220 + 65% AP`). Dummy holds listed items only (`0` MR; `25` armor with Steelcaps).

| Step | Dummy items           | Hit | Raw  | Screen | White | Last hit |
| ---- | --------------------- | --- | ---- | ------ | ----- | -------- |
| 3-0  | (none)                | AA  | 90.5 | 90     |       | 91       |
| 3-0  | (none)                | Ab  | 220  | 220    |       | 220      |
| 3-1  | Steelcaps             | AA  | 90.5 | 65     |       | 65       |
| 3-1  | Steelcaps             | Ab  | 220  | 220    |       | 220      |
| 3-2  | Celestial             | AA  | 90.5 | 58     | -32   | 59       |
| 3-3  | Celestial + Steelcaps | AA  | 90.5 | 42     | -24   | 42       |

---

### Block 4: Crits, Randuin's, and Warden's Mail

Level 18 Neeko (`90.5` base AD) with crit cloaks (`200%` crit damage) plus any listed attacker items. Dummy holds listed items only (`75` armor with Randuin, `115` with Randuin + Warden, `140` with Randuin + Warden + Steelcaps). All white values below are Warden's Mail except `4-4` (Celestial); when both Celestial and Warden were present (`4-10`, `4-11`, `4-14`), only Warden's white number was recorded.

| Step | Attacker            | Dummy                                    | Hit     | Raw  | Screen | White           | Last hit | HP lost |
| ---- | ------------------- | ---------------------------------------- | ------- | ---- | ------ | --------------- | -------- | ------- |
| 4-0  | (none)              | (none)                                   | AA      | 90.5 | 90     |                 | 91       |         |
| 4-1  | (none)              | (none)                                   | AA crit | 181  | 181    |                 | 181      |         |
| 4-2  | (none)              | Randuin                                  | AA      | 90.5 | 51     |                 | 52       | 51      |
| 4-3  | (none)              | Randuin                                  | AA crit | 181  | 72     |                 | 103      | 72      |
| 4-4  | (none)              | Randuin + Celestial                      | AA crit | 181  | 47     | -37 (Celestial) | 67       | 47      |
| 4-5  | Horizon             | (none)                                   | AA crit | 181  | 199    |                 | 199      |         |
| 4-6  | (none)              | Randuin + Warden                         | AA crit | 181  | 48     | -15             | 69       | 48      |
| 4-7  | (none)              | Randuin + Warden                         | AA      | 90.5 | 33     | -8              | 34       | 33      |
| 4-8  | (none)              | Randuin + Warden + Steelcaps             | AA      | 90.5 | 27     | -7              | 27       |         |
| 4-9  | (none)              | Randuin + Warden + Steelcaps             | AA crit | 181  | 38     | -14             | 54       | 38      |
| 4-10 | (none)              | Randuin + Warden + Steelcaps + Celestial | AA      | 90.5 | 17     | -4              | 18       | 17      |
| 4-11 | (none)              | Randuin + Warden + Steelcaps + Celestial | AA crit | 181  | 25     | -9              | 35       | 24      |
| 4-12 | Hexoptics           | (none)                                   | AA crit | 291  | 320    |                 | 320      |         |
| 4-13 | Hexoptics + Horizon | (none)                                   | AA crit | 291  | 352    |                 | 352      |         |
| 4-14 | Hexoptics + Horizon | Randuin + Warden + Steelcaps + Celestial | AA crit | 291  | 50     | -15             | 71       | 49      |

---

### Block 5: Warden's Mail, Wit's End, Shadowflame, and Infinity Edge

Level 18 Neeko (`90.5` base AD), `Ab` = rank 5 E (`220 + 65% AP`).

#### 5A: Warden's Mail with Abilities, Mandate, and Bloodsong

Dummy holds Warden's Mail only (`40` armor). Pickaxe equipped in `5-2` to `5-4` (`115.5` AD) so pre-Warden damage exceeds `75` and hits the flat `15` cap instead of the `20%` cap.

| Step | Attacker                      | Hit | Raw   | Screen | White | Last hit | HP lost |
| ---- | ----------------------------- | --- | ----- | ------ | ----- | -------- | ------- |
| 5-0  | (none)                        | Ab  | 220   | 220    |       | 220      |         |
| 5-1  | (none)                        | AA  | 90.5  | 51     | -13   | 52       | 51      |
| 5-2  | Pickaxe                       | AA  | 115.5 | 67     | -15   | 68       | 67      |
| 5-3  | Pickaxe + Mandate             | AA  | 115.5 | 73     | -15   | 73       |         |
| 5-4  | Pickaxe + Mandate + Bloodsong | AA  | 115.5 | 77     | -15   | 78       |         |

#### 5B: Magic On-Hit (Wit's End), Shadowflame, and Infinity Edge

Dummy holds Warden's Mail plus any extra listed items, except `5-20` and `5-21` (plain dummy). Shadowflame tests run with the dummy below `40%` HP. Raw magic is listed pre-Shadowflame (`45` for Wit's End; `291.5` for Neeko E with Shadowflame). With IE, AA raw is `165.5` and AA crit raw is `380.65`.

| Step | Attacker                     | Dummy (besides Warden)  | Hit     | Raw                    | Screen              | White | Last hit | HP lost |
| ---- | ---------------------------- | ----------------------- | ------- | ---------------------- | ------------------- | ----- | -------- | ------- |
| 5-5  | Wit's End                    | (none)                  | AA      | 90.5 phys + 45 magic   | 51 phys + 45 magic  | -13   | 97       | 96      |
| 5-6  | Wit's End                    | (none)                  | AA crit | 181 phys + 45 magic    | 114 phys + 45 magic | -15   | 159      |         |
| 5-7  | Wit's End + IE               | (none)                  | AA      | 165.5 phys + 45 magic  | 103 phys + 45 magic | -15   | 148      |         |
| 5-8  | Wit's End + IE               | (none)                  | AA crit | 380.65 phys + 45 magic | 257 phys + 45 magic | -15   | 302      | 301     |
| 5-9  | Wit's End + Shadowflame      | (none)                  | AA      | 90.5 phys + 45 magic   | 51 phys + 54 magic  | -13   | 106      |         |
| 5-10 | Wit's End + Shadowflame      | Randuin                 | AA      | 90.5 phys + 45 magic   | 33 phys + 51 magic  | -8    | 85       |         |
| 5-11 | Wit's End + Shadowflame      | Randuin                 | AA crit | 181 phys + 45 magic    | 48 phys + 51 magic  | -15   | 120      |         |
| 5-12 | Wit's End + Shadowflame + IE | Randuin                 | AA      | 165.5 phys + 45 magic  | 61 phys + 53 magic  | -15   | 115      |         |
| 5-13 | Wit's End + Shadowflame + IE | Randuin                 | AA crit | 380.65 phys + 45 magic | 113 phys + 53 magic | -15   | 215      | 167*    |
| 5-14 | Wit's End + Shadowflame      | Randuin + Steelcaps     | AA      | 90.5 phys + 45 magic   | 27 phys + 51 magic  | -7    | 78       |         |
| 5-15 | Wit's End + Shadowflame      | Randuin + Steelcaps     | AA crit | 181 phys + 45 magic    | 38 phys + 51 magic  | -14   | 106      |         |
| 5-16 | Wit's End + Shadowflame + IE | Randuin + Steelcaps     | AA      | 165.5 phys + 45 magic  | 49 phys + 53 magic  | -12   | 103      |         |
| 5-17 | Wit's End + Shadowflame + IE | Randuin + Steelcaps     | AA crit | 380.65 phys + 45 magic | 89 phys + 53 magic  | -15   | 181      | 142     |
| 5-18 | Shadowflame                  | Randuin + Steelcaps     | Ab      | 291.5                  | 332                 |       | 332      |         |
| 5-19 | Shadowflame + IE             | Randuin + Steelcaps     | Ab      | 291.5                  | 345                 |       | 345      |         |
| 5-20 | Shadowflame                  | plain dummy (no Warden) | Ab      | 291.5                  | 350                 |       | 350      |         |
| 5-21 | Shadowflame + IE             | plain dummy (no Warden) | Ab      | 291.5                  | 367                 |       | 367      |         |

_\*`5-13` HP lost may be slightly approximate because the dummy had to be brought below 40% HP first and may have had fractional HP._

---

### Block 6: Damage Over Time (Liandry's Burn)

Level 18 Neeko with Liandry (damage boost pre-stacked to full strength on another dummy before every test), `Ab` = rank 5 E (`259` raw with Liandry; `307.75` raw in `6-5` with Horizon). Dummy max HP is `5000` (`5200` with Celestial), giving raw burn of `50/tick` (`52/tick` with Celestial) over `6` ticks.

| Step | Setup                                         | Burn ticks (Screen) | Tick last hit | E hit | Total HP lost |
| ---- | --------------------------------------------- | ------------------- | ------------- | ----- | ------------- |
| 6-0  | Burn only                                     | 6x 52               | 53            | 274   | 592           |
| 6-1  | Abyssal (in range whole burn)                 | 6x 59               | 59            | 307   | 664           |
| 6-2  | Abyssal (walked out after tick 1)             | 1x 59, 5x 52        | 59, then 53   | 307   | 631           |
| 6-3  | Celestial (+200 HP only, reduction off)       | 6x 55               | 55            | 274   | 605           |
| 6-4  | Celestial (reduction active, then wears off)* | 3x 35, 2x 55*       | 36, then 55   | 214*  | 432           |
| 6-5  | Horizon (triggered after tick 2)              | 2x 52, 4x 58        | 53, then 58   | 326   | 664           |
| 6-6  | LDR (full strength vs 5000 HP dummy)          | 6x 60               | 61            | 313   | 676           |

_\*In `6-4`, tick 1 (`35.83`, `-20` white) landed at the same moment as Neeko E (`178.45`, `-97` white) and merged visually into the `214` popup. Celestial's reduction stayed active for the first 4 ticks, then wore off for the final 2 ticks (`178.45 + 4x 35.83 + 2x 55.12 = 432`)._

---

### Block 7: Amumu's Curse

Level 18 Amumu (`121.6` base AD), `E` = rank 5 (`185 + 50% AP`). Plain dummy unless noted; Shadowflame rows (`7-8`, `7-9`) run with the dummy below `40%` HP.

| Step | Effects                                  | Hit | Raw                   | Magic | True | White | Last hit |
| ---- | ---------------------------------------- | --- | --------------------- | ----- | ---- | ----- | -------- |
| 7-0  | No curse (baseline)                      | E   | 185                   | 185   |      |       | 185      |
| 7-1  | Curse                                    | E   | 185                   | 185   | 18   |       | 204      |
| 7-2  | Curse + dummy MR raised by 40            | E   | 185                   | 132   | 18   |       | 151      |
| 7-3  | Curse + Horizon (triggered)              | E   | 222.5                 | 244   | 26   |       | 272      |
| 7-4  | Curse + Abyssal                          | E   | 185                   | 207   | 20   |       | 228      |
| 7-5  | Curse + Mandate (stun with Q, then E)    | E   | 215                   | 230   | 23   |       | 253      |
| 7-6  | Curse + Celestial (on dummy)             | E   | 185                   | 120   | 12   | -65   | 132      |
| 7-7  | Curse + Wit's End                        | AA  | 121.6 phys + 45 magic | 45    | 4    |       | 171      |
| 7-8  | Curse + Shadowflame                      | E   | 240                   | 288   | 35   |       | 323      |
| 7-9  | Curse + Shadowflame + Randuin (on dummy) | E   | 240                   | 274   | 31   |       | 305      |

---

### Block 8: Shadowflame Follow-Up and Native Ability Crits

#### 8A: Shadowflame with Multipliers

Level 18 Neeko, `Ab` = rank 5 E (`220 + 65% AP`). Plain dummy below `40%` HP unless listed (Shadowflame-alone baseline = `5-20`, `350`).

| Step | Setup                           | Hit | Raw    | Screen | White | Last hit |
| ---- | ------------------------------- | --- | ------ | ------ | ----- | -------- |
| 8-0  | Shadowflame + Horizon (active)  | Ab  | 340.25 | 449    |       | 449      |
| 8-1  | Shadowflame + Abyssal           | Ab  | 291.5  | 392    |       | 392      |
| 8-2  | Shadowflame + Celestial (dummy) | Ab  | 291.5  | 227    | -123  | 227      |

#### 8B: Shadowflame on Liandry's Burn

Level 18 Neeko with Shadowflame + Liandry (`170` AP -> `330.5` raw E; Liandry `+6%` pre-stacked on another dummy before every hit). Dummy below `40%` HP at `5000` max HP (`5350` max HP with Randuin's `+350` HP in `8-5` and `8-6`), giving raw burn of `50/tick` (`53.5/tick` with Randuin).

| Step | Setup                                | Burn ticks (Screen) | Tick last hit | E hit | Total HP lost |
| ---- | ------------------------------------ | ------------------- | ------------- | ----- | ------------- |
| 8-3  | Shadowflame + Liandry                | 6x 64               | 64            | 420   | 802           |
| 8-4  | Shadowflame + Liandry + IE           | 6x 67               | 67            | 441   | 842           |
| 8-5  | Shadowflame + Liandry + Randuin      | 6x 65               | 65            | 399   | 787           |
| 8-6  | Shadowflame + Liandry + IE + Randuin | 6x 67               | 67            | 414   | 816           |

#### 8C: Native Ability Crit vs Randuin's (Miss Fortune R)

Miss Fortune R rank 3 with `100%` crit chance and `170.8` total AD (`95.8` base + `75` from items; non-IE rows used passive-free AD items for the same `+75` AD). Per wave: non-crit = `40 + 60% AD` (`142.48` raw); crit (`145%`) = `58 + 87% AD` (`206.60` raw); crit with IE (`158.5%`) = `63.4 + 95.1% AD` (`225.83` raw). Dummies had `75` armor in `8-7` to `8-10` (from Randuin or non-Randuin armor items) and `0` armor in `8-11`.

| Step | Setup                           | Hit     | Raw    | Screen | Last hit |
| ---- | ------------------------------- | ------- | ------ | ------ | -------- |
| 8-7  | 75 armor (non-Randuin baseline) | Ab crit | 206.6  | 118    | 118      |
| 8-8  | Randuin (75 armor)              | Ab crit | 206.6  | 83     | 118      |
| 8-9  | IE + 75 armor (non-Randuin)     | Ab crit | 225.83 | 129    | 129      |
| 8-10 | IE + Randuin (75 armor)         | Ab crit | 225.83 | 90     | 129      |
| 8-11 | IE + plain dummy (0 armor)      | Ab crit | 225.83 | 226    | 226      |

---

### Block M1: Exhaust (Multiplayer)

Level 18 Neeko (inferred from `220` rank-5 E and `139.1` AA = `90.5 + (45 x 1.08)` with Shojin AD), with Immortal Path + Shojin (`x 1.04` AA, `x 1.16` Ab). Enemy friend cast Exhaust on the attacker and supplied Celestial to the dummy where listed (Celestial was also active in `M1-5`).

| Step | Effects                       | Hit | Raw    | Screen | White (Exh / Cel) | Last hit | HP lost |
| ---- | ----------------------------- | --- | ------ | ------ | ----------------- | -------- | ------- |
| M1-0 | Exhaust                       | AA  | 139.1  | 94     | -51               | 94       | 94      |
| M1-0 | Exhaust                       | Ab  | 220    | 165    | -89               | 166      | 166     |
| M1-2 | Exhaust + Abyssal             | Ab  | 220    | 185    | -100              | 186      | 185     |
| M1-3 | Exhaust + Celestial           | Ab  | 220    | 107    | -58 / -90         | 108      | 107     |
| M1-4 | Exhaust + Abyssal + Celestial | Ab  | 220    | 120    | -65 / -101        | 121      | 120     |
| M1-5 | Exhaust + Horizon + Celestial | Ab  | 272.65 | 145    | -78 / -121        | 145      | 145     |

---

### Block M2: Knight's Vow (Multiplayer)

Same attacker setup as M1 (`x 1.04` AA, `x 1.16` Ab). Enemy Riven (lvl 1: `33` armor / `32` MR, or lvl 2: `36.17` armor / `33.48` MR, due to a possible accidental level-up; plus Knight's Vow armor) partnered with the enemy dummy.

| Step | Effects                          | Hit | Raw   | Dummy screen | Dummy white | Dummy last hit | Dummy HP lost | Holder screen        |
| ---- | -------------------------------- | --- | ----- | ------------ | ----------- | -------------- | ------------- | -------------------- |
| M2-0 | Knight's Vow                     | AA  | 139.1 |              |             | 124            | 124           | 11 phys              |
| M2-0 | Knight's Vow                     | Ab  | 220   |              |             | 219            | 219           | 27 magic             |
| M2-1 | Knight's Vow + Exhaust           | AA  | 139.1 | 80           | -44         | 81             | 80            | 7 phys (-4 white)    |
| M2-1 | Knight's Vow + Exhaust           | Ab  | 220   | 142          | -77         | 143            | 143           | 18 magic (-10 white) |
| M2-2 | Knight's Vow + Celestial (dummy) | Ab  | 220   | 142          | -90         | 142            | 142           | 18 magic             |
| M2-3 | Knight's Vow + Abyssal           | Ab  | 220   |              |             | 245            | 245           | 34                   |
| M2-4 | Knight's Vow + Abyssal + Exhaust | Ab  | 220   | 159          | -86         | 160            | unknown*      | 22 magic (-12 white) |

_\*Dummy was already at 0 HP in `M2-4`._

---

### Block M3: Chemtech Soul Damage Reduction (Multiplayer)

Level 18 Neeko (`90.5` base AD, `Ab` = rank 5 E), no damage boosts (`+135 AD` = `225.5` AD in `M3-8` and `M3-9`, crit raw `451`). Target: enemy level 18 Briar (`2240` HP, `106.5` base armor, `66.85` base MR) whose team has Chemtech Soul.

| Step  | Briar state / items             | Hit     | Raw  | Screen | White |
| ----- | ------------------------------- | ------- | ---- | ------ | ----- |
| M3-0  | Above 50% HP (baseline)         | AA      | 90.5 | 43     |       |
| M3-0  | Above 50% HP (baseline)         | Ab      | 220  | 131    |       |
| M3-1  | Below 50% HP                    | AA      | 90.5 | 38     |       |
| M3-1  | Below 50% HP                    | Ab      | 220  | 114    |       |
| M3-2  | Below 50% HP + Celestial        | Ab      | 220  | 74     | -47   |
| M3-3  | Below 50% HP + Celestial        | AA      | 90.5 | 24     | -16   |
| M3-4  | Below 50% HP + Steelcaps        | AA      | 90.5 | 30     |       |
| M3-5  | Above 50% HP                    | AA crit | 181  | 88     |       |
| M3-6  | Below 50% HP                    | AA crit | 181  | 76     |       |
| M3-7  | Below 50% HP + Randuin          | AA crit | 181  | 39     |       |
| M3-8  | Below 50% HP + Randuin + Warden | AA crit | 451  | 75     | -15   |
| M3-9  | Below 50% HP + Warden           | AA crit | 451  | 144    | -15   |
| M3-10 | Below 50% HP + Warden           | AA      | 90.5 | 25     | -6    |
| M3-11 | Below 50% HP + Warden           | AA crit | 181  | 51     | -13   |

---

### Block M4: Fizz Passive Flat Reduction (Multiplayer)

Level 18 Neeko (`90.5` base AD, `Ab` = rank 5 E). Target: enemy level 18 Fizz (`104.2` base armor, `66.85` base MR, `0` AP -> passive `-4` flat damage).

| Step  | Setup                                               | Hit     | Raw   | Screen | White |
| ----- | --------------------------------------------------- | ------- | ----- | ------ | ----- |
| M4-0  | Fizz baseline                                       | AA      | 90.5  | 42     |       |
| M4-0  | Fizz baseline                                       | Ab      | 220   | 129    |       |
| M4-1  | Fizz + Celestial                                    | Ab      | 220   | 83     | -47   |
| M4-2  | Fizz + Celestial                                    | AA      | 90.5  | 26     | -16   |
| M4-3  | Fizz + armor/MR items (`144.2` armor, `111.85` MR)  | AA      | 90.5  | 35     |       |
| M4-4  | Fizz + armor/MR items (`144.2` armor, `111.85` MR)  | Ab      | 220   | 101    |       |
| M4-5  | Fizz + Warden (`144.2` armor)                       | AA      | 90.5  | 28     | -7    |
| M4-6  | Fizz + Abyssal (on attacker)                        | Ab      | 220   | 145    |       |
| M4-8  | Fizz + Warden + armor items (`409.2` total armor)   | AA      | 90.5  | 13     | -3    |
| M4-9  | Fizz + Warden + armor items (`500.7` total armor)   | AA      | 90.5  | 11     | -3    |
| M4-10 | Fizz + armor items (`409.2` total armor, no Warden) | AA      | 90.5  | 16     |       |
| M4-11 | Fizz + armor items (`500.7` total armor, no Warden) | AA      | 90.5  | 14     |       |
| M4-13 | Fizz + Randuin                                      | AA crit | 181   | 44     |       |
| M4-14 | Fizz + Randuin, Shadowflame on attacker (<40% HP)*  | Ab      | 291.5 | 216    |       |

_\*Shadowflame's `15` flat magic pen lowers Fizz's effective MR from `66.85` to `51.85` in `M4-14`._

#### M4-12: Liandry's Burn on Fizz

Neeko with pre-stacked Liandry (`+6%`), Fizz at `7051` max HP (`70.51` raw/tick) and `66.85` MR: `6x 42` on screen.

#### On-Hit Effects and Multi-Missile Procs on Fizz (Patch 26.24)

Level 1 Ivern (`50` base AD, rank 1 W, `2x` adaptive + `1x` flat HP shards) attacking a level 1 Fizz bot (`26` armor, `32` MR, `-4` flat reduction). Every on-hit effect is reduced by `-4` individually (even when same-frame hits merge into one floating number on screen); tested separately on Lulu's passive, all `3` Pix bolts are also reduced individually.

| Setup                                                      | Raw (phys / magic)                                                                | Screen                                  |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------- |
| Wit's End                                                  | `50` AA / `45` Wit's End                                                          | `36` phys + `31` magic                  |
| Wit's End + Brushmaker                                     | `50` AA / `45` Wit's End + `25.4` Brushmaker                                      | `36` phys + `31` magic, `16` Brushmaker |
| Wit's End + Nashor's + Muramana + W (`98` AP, `1450` mana) | `114` AA + `17.4` Muramana / `45` Wit's End + `29.7` Nashor's + `49.4` Brushmaker | `97` phys + `50` magic, `34` Brushmaker |

---

### Block M5: Amumu E Flat Reduction (Multiplayer)

Level 18 Neeko (`90.5` base AD, `Ab` = rank 5 E). Target: enemy level 18 Amumu (`101` base armor, `66.85` base MR, E passive `-13` flat physical damage).

| Step | Setup             | Hit | Raw                  | Screen             | White |
| ---- | ----------------- | --- | -------------------- | ------------------ | ----- |
| M5-0 | Amumu baseline    | AA  | 90.5                 | 38                 |       |
| M5-1 | Amumu baseline    | Ab  | 220                  | 131                |       |
| M5-2 | Amumu + Celestial | AA  | 90.5                 | 22                 | -16   |
| M5-3 | Amumu + Wit's End | AA  | 90.5 phys + 45 magic | 38 phys + 26 magic |       |

---

### Block M7: Kassadin Passive (`-10%` Magic Damage Taken, Multiplayer, Patch 26.24)

Level 18 Neeko (`90.5` base AD, `2x` adaptive force shards = `+18` AP, `Ab` = rank 5 E -> `231.7` raw bare, `303.2` raw with Shadowflame). Target: enemy Kassadin at level 1 (`21` armor, `30` MR) in `M7-0`, and level 18 (`89` armor, `52.1` MR) from `M7-1` onward.

| Step | Setup                                                | Hit | Raw                  | Screen             | White |
| ---- | ---------------------------------------------------- | --- | -------------------- | ------------------ | ----- |
| M7-0 | Kassadin lvl 1 baseline                              | AA  | 90.5                 | 74                 |       |
| M7-0 | Kassadin lvl 1 baseline                              | Ab  | 231.7                | 160                |       |
| M7-1 | Kassadin lvl 18 + Celestial                          | Ab  | 231.7                | 89                 | -54   |
| M7-2 | Kassadin lvl 18 + Abyssal (on attacker)              | Ab  | 231.7                | 153                |       |
| M7-3 | Kassadin lvl 18 (`< 40%` HP) + Shadowflame           | Ab  | 303.2                | 239                |       |
| M7-4 | Kassadin lvl 18 (`< 40%` HP) + Shadowflame + Abyssal | Ab  | 303.2                | 268                |       |
| M7-5 | Kassadin lvl 18 + Wit's End (on attacker)            | AA  | 90.5 phys + 45 magic | 47 phys + 26 magic |       |

---

### Ivern W Brushmaker (Patch 26.24, Solo & Multiplayer)

All rows used `2x` adaptive force + `1x` flat HP rune shards on plain dummies (`0` armor, `0` MR, `1000` HP).

- **Solo Actualizer check:** Level 18 Ivern (`101` AD, rank 5 W, `108` AP with Actualizer -> `92.4` raw magic on-hit) dealt `101` phys + `92` magic both before and after activating Actualizer (`+16.5%` did not apply).
- **Ally Brushmaker (Multiplayer):** Level 18 Neeko (`mid` quest + Immortal Path `+4%` + Shojin; `156.79` phys AA without Actualizer, `144.66` phys AA with Actualizer) attacking with rank 5 W Brushmaker from ally level 9 Ivern (Shojin, no Immortal Path; `0` AP -> `30` raw ally magic without Actualizer, `108` AP -> `40.8` raw ally magic with Actualizer). Non-killing hits (healthy dummy, with `Dummy HP lost` recorded) used Ivern's multipliers; killing-blow hits (`0 HP` dummy) transferred ownership to Neeko. Activating Actualizer on either champion had no effect.

| Items (both)        | Shojin stacks (Neeko / Ivern) | Owner (non-killing / killing blow) | Raw ally magic | Screen (phys / magic)     | Dummy HP lost                               |
| ------------------- | ----------------------------- | ---------------------------------- | -------------- | ------------------------- | ------------------------------------------- |
| Shojin              | `0 / 0`                       | Ivern (non-killing)                | 30             | `156` phys / `30` (Ivern) | `186`                                       |
| Shojin              | `0 / 0`                       | Neeko (killing blow)               | 30             | `156` phys / `31`         |                                             |
| Shojin              | `0 / 4`                       | Ivern (non-killing)                | 30             | `156` phys / `33` (Ivern) | `190` (3 hits: `1000 -> 810 -> 620 -> 429`) |
| Shojin              | `2 / 4`                       | Neeko (killing blow)               | 30             | `156` phys / `33`         |                                             |
| Shojin              | `4 / 0`                       | Neeko (killing blow)               | 30             | `156` phys / `34`         |                                             |
| Shojin + Actualizer | `0 / 0`                       | Ivern (non-killing)                | 40.8           | `144` phys                | `185` (3 hits: `1000 -> 815 -> 630 -> 444`) |
| Shojin + Actualizer | `0 / 4`                       | Ivern (non-killing)                | 40.8           | `144` phys                | `190`                                       |
| Shojin + Actualizer | `0 / 4`                       | Neeko (killing blow)               | 40.8           | `144` phys / `42`         |                                             |
| Shojin + Actualizer | `4 / 4`                       | Neeko (killing blow)               | 40.8           | `144` phys / `47`         |                                             |

- **Ally Brushmaker Void Staff + Shojin vs `100` Resists (Killing-Blow Redirect Confirmation):** Level 18 Neeko + ally level 18 Ivern (bare, `18 AP` -> `31.8` raw ally magic), both `2x` adaptive + flat HP shards, all abilities maxed. Hitting a `100` armor/MR dummy at `68 HP` (where `67.75` phys AA leaves it alive and Brushmaker deals the killing blow) was the exact first hit to flip from Ivern-owned (`15.9` magic, no popup on Neeko) to Neeko-owned (`22.26` magic, applying both Neeko's Void Staff `40%` magic pen and Shojin `+12%`); letting the dummy heal back to full HP or switching to a full-HP dummy next to it immediately reverted to Ivern-owned.

| Neeko items               | Dummy state                  | Owner                | Screen (Neeko)          | Dummy HP lost             |
| ------------------------- | ---------------------------- | -------------------- | ----------------------- | ------------------------- |
| Void Staff                | `100` resists, full HP       | Ivern (non-killing)  | `45` phys               | `61`                      |
| Void Staff + Shojin (`4`) | `100` resists, `578` / full  | Ivern (non-killing)  | `67` phys               | `83` (`578 -> 495`, `83`) |
| Void Staff + Shojin (`4`) | `100` resists, `68` / `0` HP | Neeko (killing blow) | `67` phys + `22` magic  |                           |
| Void Staff + Shojin (`4`) | `0` resists, `0` HP          | Neeko (killing blow) | `135` phys + `35` magic |                           |

---

### Block M8: Lulu Passive (Pix, Faerie Companion) (Patch 26.24, Solo & Multiplayer)

All rows used level 18 champions with `2x` adaptive force + `1x` flat HP rune shards on plain dummies (`0` armor, `0` MR, `1000` HP) unless noted. Lulu's passive fires `3` bolts per basic attack, each dealing `39 + 5% AP` magic damage at level 18 (`117 + 15% AP` combined). Both clients see Pix's blue floating numbers regardless of ownership, typically merged `2 + 1` (`floor(2 x bolt)` + `floor(1 x bolt)`).

#### M8-Solo: Lulu Baseline

Confirms Shojin (`+12%`) boosts Pix and Actualizer (`+16.5%`) does not.

| Step | Lulu items / state              | Raw Pix (3x bolt) | Screen (phys / magic)            | Dummy HP lost |
| ---- | ------------------------------- | ----------------- | -------------------------------- | ------------- |
| M8-0 | Bare (`18 AP`)                  | `119.7` (`120`)   | `91` phys + (`79` + `39`) magic  | `210`         |
| M8-1 | Shojin (`4` stacks, `+12%`)     | `117`             | `147` phys + (`87` + `43`) magic | `278`         |
| M8-2 | Actualizer (inactive, `108 AP`) | `133.2` (`133`)   | `91` phys + (`44` + `44` + `44`) | `224`         |
| M8-3 | Actualizer (active, `+16.5%`)   | `133.2` (`133`)   | `91` phys + (`88` + `44`) magic  | `224`         |

#### M8A: Session 1 (Ally Neeko Has Mid Quest + Immortal Path, Lulu Does Not)

In `M8-12` to `M8-14`, Dummy had `100` armor & MR and Neeko had sold Immortal Path boots (keeping the mid quest `+8%` bonus AD/AP passive).

| Step  | Ally (Neeko)                                 | Lulu (caster)                                  | Owner               | Screen (phys / magic)            | Dummy HP lost |
| ----- | -------------------------------------------- | ---------------------------------------------- | ------------------- | -------------------------------- | ------------- |
| M8-4  | Immortal Path (`+4%`)                        | (none)                                         | Lulu (non-killing)  | `94` phys + (`79` + `39`) magic  | `213`         |
| M8-5  | Immortal Path + Riftmaker (`+8%`)            | (none)                                         | Lulu (non-killing)  | `101` phys + (`39` + `79`) magic | `221`         |
| M8-6  | Immortal Path                                | Riftmaker (`+8%`, pre-stacked before E)        | Lulu (non-killing)  | `94` phys + (`94` + `47`) magic  | `236`         |
| M8-7  | Immortal Path + Riftmaker (`+8%`)            | Riftmaker (`+8%`, pre-stacked before E)        | Lulu (non-killing)  | `101` phys + (`94` + `47`) magic | `243`         |
| M8-8  | Immortal Path + Shojin (`0` stacks)          | Shojin (`4` stacks)                            | Lulu (non-killing)  | `156` phys + (`43` + `87`) magic | `287`         |
| M8-9  | Immortal Path + Shojin (`4` stacks)          | Shojin (`0` stacks)                            | Lulu (non-killing)  | `156` phys + (`78` + `39`) magic | `273`         |
| M8-9B | Immortal Path + Shojin (`4` stacks)          | Shojin (`0` stacks)                            | Ally (killing blow) | `156` phys + (`90` + `45`) magic |               |
| M8-10 | Immortal Path + Shojin (`4` stacks)          | Shojin (`4` stacks)                            | Lulu (non-killing)  | `156` phys + (`43` + `87`) magic |               |
| M8-11 | Immortal Path                                | Riftmaker (cast E at `0`, then stack to `+8%`) | Lulu (non-killing)  | `94` phys + (`94` + `47`) magic  | `236`         |
| M8-12 | Void Staff (`100` resists, no Immortal Path) | (none)                                         | Lulu (non-killing)  | `45` phys + (`19` + `39`) magic  | `105`         |
| M8-13 | (none, `100` resists, no Immortal Path)      | Void Staff                                     | Lulu (non-killing)  | `45` phys + (`27` + `55`) magic  | `128`         |
| M8-14 | Void Staff + Shojin (`4`, `100` res, no IP)  | (none)                                         | Ally (killing blow) | `69` phys + (`55` + `27`) magic  |               |

#### M8B: Session 2 (Lulu Has Mid Quest + Immortal Path, Ally Neeko Does Not)

Notice `M8-15B`, `M8-16B`, and `M8-19B`: on a killing blow (`0 HP` dummy), ownership transfers unconditionally to the attacking ally even when the ally has lower multipliers than Lulu (causing Pix's damage to drop), while raw base damage still scales from Lulu's AP (`M8-16B`, `M8-20`).

| Step   | Ally (Neeko)                  | Lulu (caster, mid quest + Immortal Path `+4%`) | Owner               | Screen (phys / magic)            | Dummy HP lost |
| ------ | ----------------------------- | ---------------------------------------------- | ------------------- | -------------------------------- | ------------- |
| M8-15  | (none)                        | Immortal Path                                  | Lulu (non-killing)  | `90` phys + (`41` + `83`) magic  | `215`         |
| M8-15B | (none)                        | Immortal Path                                  | Ally (killing blow) | `90` phys + (`79` + `39`) magic  |               |
| M8-16  | (none)                        | Immortal Path + Riftmaker (`+8%`)              | Lulu (non-killing)  | `90` phys + (`49` + `99`) magic  | `239`         |
| M8-16B | (none)                        | Immortal Path + Riftmaker (`+8%`)              | Ally (killing blow) | `90` phys + (`88` + `44`) magic  |               |
| M8-17  | Riftmaker (`+8%`)             | Immortal Path                                  | Lulu (non-killing)  | `97` phys + (`41` + `83`) magic  | `222`         |
| M8-17B | Riftmaker (`+8%`)             | Immortal Path                                  | Ally (killing blow) | `97` phys + (`43` + `86`) magic  |               |
| M8-18  | Shojin (`4` stacks)           | Immortal Path + Shojin (`0` stacks)            | Ally (killing blow) | `146` phys + (`87` + `43`) magic |               |
| M8-19  | Shojin (`0` stacks)           | Immortal Path + Shojin (`4` stacks)            | Lulu (non-killing)  | `146` phys + (`45` + `90`) magic | `282`         |
| M8-19B | Shojin (`0` stacks)           | Immortal Path + Shojin (`4` stacks)            | Ally (killing blow) | `146` phys + (`78` + `39`) magic |               |
| M8-20  | Actualizer (active, `+16.5%`) | Immortal Path + Actualizer (inactive)          | Ally (killing blow) | `90` phys + (`44` + `89`) magic  |               |

---

### Block 17: Corki Passive (Hextech Munitions), Runaan's Hurricane Bolts, and Spellblades (Patch 26.24)

Level 18 Corki (`94.5` base AD, `1030` base mana, rank 5 E shredding `-20` armor & `-20` MR at `4` stacks) with non-adaptive rune shards (`attack speed + move speed + flat HP`). Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted. Rows suffixed `-R` record the secondary target dummy hit by a Runaan's Hurricane bolt (`60%` AD = `56.7` raw at base AD).

#### 17A: Resists, Crits, and Target Reductions

| Step   | Attacker items            | Dummy                           | Hit     | Screen (phys / true) | Last hit | HP lost |
| ------ | ------------------------- | ------------------------------- | ------- | -------------------- | -------- | ------- |
| 17-0   | (none)                    | plain                           | AA      | 94 / 18              | 113      | 113     |
| 17-0-R | Runaan                    | plain                           | AA      | 56 / 11              | 68       | 68      |
| 17-0-R | Runaan                    | plain                           | AA crit | 113 / 23             | 136      | 136     |
| 17-1   | (none)                    | `100` armor                     | AA      | 47 / 18              | 66       | 66      |
| 17-1-R | Runaan                    | `100` armor                     | AA      | 28 / 11              | 40       | 39      |
| 17-1-R | Runaan                    | `100` armor                     | AA crit | 57 / 23              | 79       | 79      |
| 17-2   | (none)                    | Celestial (`-35%`, active)      | AA      | 61 / 18 (-34)        | 80       | 80      |
| 17-2-R | Runaan                    | Celestial (`-35%`, active)      | AA      | 36 / 11 (-20)        | 48       | 48      |
| 17-3   | (none)                    | Steelcaps + Warden (`65` armor) | AA      | 41 / 18 (-10)        | 60       | 60      |
| 17-3-R | Runaan                    | Steelcaps + Warden (`65` armor) | AA      | 24 / 11 (-6)         | 36       | 36      |
| 17-4   | IE + `100%` crit (cloaks) | plain                           | AA crit | 390 / 78             | 468      | 467     |
| 17-4-R | IE + Runaan + `100%` crit | plain                           | AA crit | 234 / 47             | 281      | 280     |
| 17-5   | IE + `100%` crit (cloaks) | Randuin (`75` armor)            | AA crit | 156 / 78             | 301      | 233     |
| 17-5-R | IE + Runaan + `100%` crit | Randuin (`75` armor)            | AA crit | 94 / 47              | 180      | 140     |

#### 17B: Attacker Multipliers, Shadowflame, and Bloodsong

| Step    | Attacker items                              | Dummy              | Hit           | Screen (phys / true) | Last hit | HP lost             |
| ------- | ------------------------------------------- | ------------------ | ------------- | -------------------- | -------- | ------------------- |
| 17-6    | Horizon Focus (triggered, `+10%`)           | plain              | AA            | 103 / 20             | 125      | 124                 |
| 17-6-R  | Horizon Focus + Runaan                      | plain              | AA            | 62 / 12              | 75       | 74                  |
| 17-6-R  | Horizon Focus + Runaan                      | plain              | AA crit       | 125 / 25             | 150      | 149                 |
| 17-7    | Hexoptics (`500+` range, non-crit)          | plain              | AA            | 164 / 32             | 197      | 197                 |
| 17-7-R  | Hexoptics + Runaan (`500+` range, non-crit) | plain              | AA            | 98 / 19              | 118      | 118                 |
| 17-8    | Shojin (`4` stacks, `+12%`)                 | plain              | AA            | 139 / 27             | 167      | 167                 |
| 17-8-R  | Shojin + Runaan (`4` stacks)                | plain              | AA            | 83 / 16              | 100      | 100                 |
| 17-9    | Actualizer (active, `+16.5%`)               | plain              | AA            | 94 / 18              | 113      | 113                 |
| 17-9-R  | Actualizer + Runaan (active)                | plain              | AA            | 56 / 11              | 68       | 68                  |
| 17-10   | Shadowflame                                 | plain (`< 40%` HP) | AA            | 94 / 18              | 113      |                     |
| 17-12   | Bloodsong (1st hit, Spellblade + debuff)    | plain              | Spellblade AA | 198 / 38             | 237      | 237 (`1000 -> 763`) |
| 17-12   | Bloodsong (2nd AA, debuff active)           | plain              | AA            | 99 / 18              | 118      | 118 (`763 -> 645`)  |
| 17-12   | Bloodsong (2nd AA, debuff active)           | plain              | AA crit       | 198 / 38 (`9` yel)   | 236      | 236 (`287 -> 51`)   |
| 17-12-R | Bloodsong + Runaan (bolt on debuffed dummy) | plain              | AA            | 59 / 11              | 71       |                     |
| 17-12-R | Bloodsong + Runaan (bolt on debuffed dummy) | plain              | AA crit       | 119 / 23 (`5` yel)   | 142      |                     |
| 17-12-R | Bloodsong + Runaan (bolt on debuffed dummy) | `100` resists      | AA            | 29 / 11              | 41       |                     |

#### 17C: Spellblades and Non-Spellblade On-Hit (Wit's End and Muramana)

In `17-16` and `17-16-R`, the dummy had `100` armor and `100` MR. In `17-22`, Corki cast E (`4` stacks = `-20` armor / `-20` MR) to proc Lich Bane, bringing Randuin's dummy to `55` armor and `-20` MR.

| Step    | Attacker items                                  | Dummy                                    | Hit           | Screen (phys / magic / true) | Last hit | HP lost             |
| ------- | ----------------------------------------------- | ---------------------------------------- | ------------- | ---------------------------- | -------- | ------------------- |
| 17-13   | Wit's End (`45` magic on-hit)                   | plain                                    | AA            | 94 / 45 / 18                 | 158      | 158                 |
| 17-13-R | Wit's End + Runaan                              | plain                                    | AA            | 56 / 45 / 11                 | 113      | 113                 |
| 17-14   | Trinity Force (`130.5` AD, `189` SB)            | plain                                    | Spellblade AA | 319 / 0 / 63                 | 383      | 383                 |
| 17-14-R | Trinity Force + Runaan                          | plain                                    | Spellblade AA | 78 / 0 / 15                  | 94       | 93                  |
| 17-15   | Trinity Force                                   | `100` armor                              | Spellblade AA | 159 / 0 / 63                 | 224      | 223                 |
| 17-16   | Lich Bane + Shadowflame (`210` AP)              | `100` armor & MR (`< 40%` HP)            | Spellblade AA | 47 / 107 / 59                | 213      | 213 (`273 -> 60`)   |
| 17-16-R | Lich Bane + Shadowflame + Runaan                | `100` armor & MR (`< 40%` HP)            | Spellblade AA | 28 / 0 / 11                  | 40       |                     |
| 17-17   | Lich Bane + Shadowflame                         | plain (`< 40%` HP)                       | Spellblade AA | 94 / 198 / 59                | 352      |                     |
| 17-18   | Muramana (`170.1` AD, `24.36` phys on-hit)      | plain                                    | AA            | 194 / 0 / 34                 | 228      | 228                 |
| 17-18-R | Muramana + Runaan                               | plain                                    | AA            | 126 / 0 / 20                 | 147      | 146                 |
| 17-19   | Muramana                                        | plain                                    | AA crit       | 365 / 0 / 68                 | 433      | 432                 |
| 17-19-R | Muramana + Runaan                               | plain                                    | AA crit       | 228 / 0 / 41                 | 269      | 269                 |
| 17-20   | Trinity Force                                   | Celestial (`-35%`, active)               | Spellblade AA | 207 / 0 / 63 (-46)           | 272      | 271 (`1200 -> 929`) |
| 17-21   | Lich Bane + Abyssal (`100` AP, `+12%` magic)    | plain                                    | Spellblade AA | 94 / 129 / 42                | 266*     | 266 (`1000 -> 734`) |
| 17-22   | Lich Bane + Shadowflame (+ Corki E `4` stacks)  | Randuin (`75` armor, `0` MR, `< 40%` HP) | Spellblade AA | 60 / 220 / 57                | 338      | 337 (`427 -> 90`)   |
| 17-23   | Hexoptics (`500+` range) + Trinity (`185.5` AD) | Steelcaps + Warden (`65` armor)          | Spellblade AA | 210 / 0 / 78 (-15)           | 289      | 289 (`1000 -> 711`) |

_\*`17-21` raw Last hit was initially noted as `256` (typo for `266`, confirmed by HP lost `1000 -> 734 = 266` and `94.5 + 129.78 + 42.075 = 266.355`)._

---

### Block 11: Sundered Sky and Fiendhunter Bolts (Patch 26.24)

Neeko level 13 (`75.375` base AD) with `2` adaptive shards + flat HP shard for `11A` and `11B`, and Neeko level 18 (`90.5` base AD) with the same shards for `11C`. Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted.

#### 11A: Sundered Sky (`80%` of normal crit damage)

| Step | Attacker items                             | Dummy                | Hit | Raw (AD) | Screen | Last hit | HP lost |
| ---- | ------------------------------------------ | -------------------- | --- | -------- | ------ | -------- | ------- |
| 11-0 | Sundered Sky (`0%` crit)                   | plain                | AA  | 126.175  | 202    | 202      | 201     |
| 11-1 | Sundered Sky + IE                          | plain                | AA  | 201.175  | 370    | 370      | 370     |
| 11-2 | Sundered Sky (`0%` crit)                   | Randuin (`75` armor) | AA  |          | 81*    | 115      | 80      |
| 11-3 | Sundered Sky + `100%` crit (cloaks, no IE) | plain                | AA  |          | 202    | 202      | 201     |
| 11-4 | Sundered Sky + IE + `100%` crit            | plain                | AA  |          | 370    | 370      | 370     |

_\*`11-2` Screen was initially noted as `91` (confirmed typo for `81`, matching `126.175 x 1.60 x 100/175 x 0.70 = 80.752`)._

#### 11B: Fiendhunter Bolts (`80%` forced crit, or normal crit + `15%` bonus true damage)

| Step  | Attacker items                                  | Dummy                    | Hit     | Screen (phys / true) | Last hit | HP lost                                    |
| ----- | ----------------------------------------------- | ------------------------ | ------- | -------------------- | -------- | ------------------------------------------ |
| 11-5  | Fiendhunter (`25%` crit)                        | plain                    | AA crit | 151/23               | 173      | 173                                        |
| 11-5  | Fiendhunter (`25%` crit)                        | plain                    | AA      | 121                  | 121      | 120                                        |
| 11-6  | Fiendhunter + IE                                | plain                    | AA crit | 371/56               | 426      | 426                                        |
| 11-6  | Fiendhunter + IE                                | plain                    | AA      | 297                  | 297      | 296                                        |
| 11-7  | Fiendhunter (`25%` crit)                        | Randuin (`75` armor)     | AA crit | 60/23                | 109      | 82                                         |
| 11-7  | Fiendhunter (`25%` crit)                        | Randuin (`75` armor)     | AA      | 48                   | 69       | 48                                         |
| 11-8  | Fiendhunter + `100%` crit (no IE)               | `75` armor (non-Randuin) | AA crit | 86/23                | 109      | 108                                        |
| 11-8  | Fiendhunter (`25%` crit, no other crit items)*  | `75` armor (non-Randuin) | AA      | 69                   | 69       | 68                                         |
| 11-9  | Fiendhunter + `100%` crit + Horizon (triggered) | plain                    | AA crit | 166/25               | 191      | 190                                        |
| 11-9  | Fiendhunter + `100%` crit + Horizon (triggered) | Randuin (`75` armor)     | AA crit | 66/25*               | 120      | 91                                         |
| 11-10 | Fiendhunter + `100%` crit + Shadowflame         | plain (`< 40%` HP)       | AA crit | 151/27               | 178      | hp from 394 (after 2 rank 5 E hits) to 216 |
| 11-11 | Fiendhunter + Sundered Sky                      | plain                    | AA crit | 202/38               | 240      | 239                                        |
| 11-11 | Fiendhunter + Sundered Sky                      | plain                    | AA      | 162                  | 162      | 161                                        |

_\*`11-8` non-crit row was taken with Fiendhunter Bolts alone (no extra crit cloaks). `11-9` Randuin Screen was initially noted as `66/55` (confirmed typo for `66/25`)._

#### 11C: Follow-Up - Hexoptics, Bloodsong, and Shadowflame + Randuin (Neeko Level 18)

| Step | Attacker items                         | Dummy                | Hit           | Screen (phys / true) | Last hit | HP lost                      |
| ---- | -------------------------------------- | -------------------- | ------------- | -------------------- | -------- | ---------------------------- |
| A1   | Fiendhunter + Hexoptics (`500+` range) | plain                | AA crit       | 344 / 47*            | 391      | 390                          |
| A2   | Fiendhunter + Hexoptics + Bloodsong    | plain                | Spellblade AA | 456 / 49 (`17` yel)  | 505      | 505 (`1000 -> 495`)          |
| A2   | Fiendhunter + Hexoptics + Bloodsong    | plain                | 2nd AA crit   | 361 / 49 (`17` yel)  | 410      | 410 (`495 -> 85`)            |
| A3   | Fiendhunter + Bloodsong                | plain                | Spellblade AA | 285 / 29 (`9` yel)   | 314      | 313 (`1000 -> 687`)          |
| A3   | Fiendhunter + Bloodsong                | plain                | 2nd AA crit   | 190 / 29 (`9` yel)   | 219      | 219 (`687 -> 468`)           |
| A4   | Fiendhunter + Shadowflame              | Randuin (`< 40%` HP) | AA crit       | 72 / 31              | 134      | `344 -> 240 -> 137` (2 hits) |

_\*A second A1 attempt showed `343` phys / `390` Last hit / `390` HP lost (likely slightly inside Hexoptics' `500` range for full strength)._

---

### Block 12: Fiora E (Forced Crit) and Essence Reaver (Patch 26.24)

Fiora level 18 (`122.1` base AD, `132.9` total AD bare), `2` adaptive shards + `1` flat HP shard, E at rank 1 (`160%` forced crit on 2nd hit). Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted. Essence Reaver Spellblade tooltip: `165` alone, `178` with IE.

#### 12A: E2 Forced Crit, IE, Randuin, and Crit Chance

| Step | Attacker items                    | Dummy                | Hit            | Screen             | Last hit | HP lost                           |
| ---- | --------------------------------- | -------------------- | -------------- | ------------------ | -------- | --------------------------------- |
| 12-0 | (none)                            | plain                | E2             | 213                | 213      | 212                               |
| 12-1 | IE                                | plain                | E2             | 333                | 333      | 332                               |
| 12-2 | (none)                            | Randuin (`75` armor) | E2             | 85                 | 122      | 85                                |
| 12-3 | IE                                | Randuin (`75` armor) | E2             | 133                | 190      | 133                               |
| 12-4 | `100%` crit (cloaks, no IE)       | plain*               | E2             | 213                | 213      | 212                               |
| 12-4 | `100%` crit (cloaks, no IE)       | Randuin (`75` armor) | E2             | 85                 | 122      | 85                                |
| 12-5 | Fiendhunter (after R)             | plain                | E2             | 213                | 213      | 212                               |
| 12-5 | Fiendhunter (after R)             | plain                | E2 ?           | 170                | 170      | 170                               |
| 12-5 | Fiendhunter (after R)             | plain                | E2 crit        | 213 phys + 32 true | 245      | 244                               |
| 12-6 | Fiendhunter + `100%` crit (no IE) | plain                | E2             | 213 phys + 32 true | 245      | 244                               |
| 12-7 | Fiendhunter + `100%` crit         | plain                | AA crit (no E) | 266 phys + 40 true | 306      | hp from 756 (after E2 hit) to 450 |

_\*`12-4` originally listed `plain` in the dummy column with the Randuin values (`85 / 122 / 85`); plain dummy results (`213 / 213 / 212`) were confirmed separately._

#### 12A Follow-Up: Fiora E + Fiendhunter Cast Order (Fiendhunter Alone, Plain Dummy)

| Cast order  | Observed outcome                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `R E E1 E2` | `8/8` times: E1 dealt `132` (no crit, did not consume a Fiendhunter stack, icon still showed `3`), E2 dealt `266` phys + `40` true. |
| `E E1 R E2` | E1 pre-R dealt `132`; E2 dealt `213` phys (`6/8` times) or `266` phys + `40` true (`2/8` times).                                    |
| `E R E1 E2` | E1 dealt `106` (`80%` AD); E2 dealt `266` phys + `40` true (`4/6` times) or `213` phys (`2/6` times).                               |

#### 12B: E2 + Spellblade (Essence Reaver)

| Step  | Attacker items      | Dummy                | Hit                       | Screen | Last hit | HP lost |
| ----- | ------------------- | -------------------- | ------------------------- | ------ | -------- | ------- |
| 12-8  | Essence Reaver      | plain                | normal AA + SB (non-crit) | 348    | 348      | 348     |
| 12-9  | Essence Reaver      | plain                | E2 + SB                   | 458    | 458      | 457     |
| 12-10 | Essence Reaver + IE | plain                | E2 + SB                   | 590    | 590      | 590     |
| 12-11 | Essence Reaver      | Randuin (`75` armor) | E2 + SB                   | 211    | 262      | 211     |
| 12-12 | Essence Reaver + IE | Randuin (`75` armor) | E2 + SB                   | 267    | 337      | 266     |

---

### Block 13: Shaco Passive (Backstab), Q (Deceive), and Sheen (Patch 26.24)

Shaco level 18 (`114` base AD, `10.8` shard bonus AD from `2` adaptive + `1` flat HP shards), Q rank 5 (`65 + 60% bonus AD` = `71.48` bare, `116.48` with IE), Passive `BasicAttackDamage` (`35 + 20% bonus AD` = `37.16` bare, `52.16` with IE; header originally wrote `35` before shard bonus AD), Q bonus crit damage (`QCritDamageMod`): `160%` base / `178%` with IE. Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted.

#### 13A: Passive and Q Baseline, Crits, IE, and Randuin

| Step  | Position & Attacker items                              | Dummy                | Hit       | Screen | Last hit | HP lost |
| ----- | ------------------------------------------------------ | -------------------- | --------- | ------ | -------- | ------- |
| 13-0  | Front, no items (`0%` crit)                            | plain                | AA        | 124    | 125      | 124     |
| 13-1  | Behind, no items (`0%` crit)                           | plain                | AA        | 161    | 162      | 161     |
| 13-2  | Front, `100%` crit (cloaks, no IE)                     | plain                | AA crit   | 250    | 250      | 249     |
| 13-3  | Behind, `100%` crit (cloaks, no IE)                    | plain                | AA crit   | 324    | 324      | 323     |
| 13-4  | Front, Q, no items (`0%` crit)                         | plain                | Q AA      | 196    | 196      | 196     |
| 13-5  | Front, Q, `100%` crit (cloaks, no IE)                  | plain                | Q AA crit | 393    | 393      | 392     |
| 13-6  | Behind, Q, no items (`0%` crit)                        | plain                | Q AA      | 374    | 374      | 373     |
| 13-7  | Behind, Q, IE (`< 100%` crit, or note if natural crit) | plain                | Q AA      | 656    | 656      | 655     |
| 13-8  | Behind, Q, IE (`< 100%` crit, or note if natural crit) | plain                | Q AA      | 847    | 847      | 847     |
| 13-9  | Front, Q, IE (`< 100%` crit, or note if natural crit)  | plain                | Q AA crit | 727    | 727      | 727     |
| 13-10 | Behind, Q, `100%` crit (cloaks, no IE)                 | plain                | Q AA      | 467    | 467      | 466     |
| 13-11 | Behind, Q, no items (`0%` crit)                        | Randuin (`75` armor) | Q AA      | 213    | 213      | 213     |
| 13-12 | Behind, Q, IE + crit cloaks (`100%` crit)              | Randuin (`75` armor) | Q AA crit | 339    | 484      | 338     |
| 13-13 | Front, Q, IE + crit cloaks (`100%` crit)               | Randuin (`75` armor) | Q AA crit | 291    | 416      | 290     |

_\*`13-7` (`656`) and `13-8` (`847`) were the two numbers observed with Behind Q + IE (`< 100%` crit), corresponding to a non-natural crit roll (`178%`) and a natural crit roll (`230%`); the original note cited `(13-8, 13-9)` by typo._

#### 13B: Shaco Q and Sheen Spellblade

Same Shaco setup with Sheen (`SpellbladeDamage` = `114`, `100%` base AD). All AAs except `13-20` were taken with Sheen ready.

| Step  | Position & Attacker items                                  | Dummy   | Hit       | Screen | Last hit | HP lost |
| ----- | ---------------------------------------------------------- | ------- | --------- | ------ | -------- | ------- |
| 13-14 | Front, sheen                                               | plain   | AA        | 238    | 239      | 238     |
| 13-15 | Back, sheen                                                | plain   | AA        | 275    | 276      | 275     |
| 13-16 | Front, Q, sheen                                            | plain   | Q AA      | 310    | 310      | 310     |
| 13-17 | Back, Q, sheen                                             | plain   | Q AA      | 488    | 488      | 487     |
| 13-18 | Front, Q, sheen + IE + cloaks (`100%` crit)                | plain   | Q AA crit | 841    | 841      | 841     |
| 13-19 | Back, Q, sheen + IE + cloaks (`100%` crit)                 | plain   | Q AA crit | 961    | 961      | 961     |
| 13-20 | Unsure ? check notes, Q, sheen + IE + cloaks (`100%` crit) | plain   | Q AA crit | 847    | 847      | 847     |
| 13-21 | Front, Q, sheen + IE + cloaks (`100%` crit)                | Randuin | Q AA crit | 356    | 481      | 356     |
| 13-22 | Back, Q, sheen + IE + cloaks (`100%` crit)                 | Randuin | Q AA crit | 404    | 549      | 404     |

_\*`13-20` (`847`) matches Behind Q + IE natural crit without Sheen (`13-8`), indicating Sheen was on its `1.5s` internal cooldown._

#### 13C: Follow-Up Checks (IE vs Randuin, Shojin, and Plated Steelcaps)

| Position & Attacker items | Dummy                   | Hit       | Screen | Last hit | HP lost |
| ------------------------- | ----------------------- | --------- | ------ | -------- | ------- |
| Behind, Q, IE (`< 100%`)  | Randuin (`75` armor)    | Q AA      | 375    | 375      | 374     |
| Behind, Q, IE (`< 100%`)  | Randuin (`75` armor)    | Q AA crit | 339    | 484      | 338     |
| Behind, Q, Shojin (`4`)   | plain                   | Q AA      | 503    | 503      | 503     |
| Front, Q, Shojin (`4`)    | plain                   | Q AA      | 268    | 268      | 268     |
| Behind, Q, bare           | Plated Steelcaps (`25`) | Q AA      | 269    | 269      | 269     |
| Front, Q, bare            | Plated Steelcaps (`25`) | Q AA      | 141    | 141      | 141     |

---

### Block 14: Yasuo (Passive `190%` Crit Damage & Q `Steel Tempest`, Patch 26.24)

Yasuo level 18 (`102.5` base AD, `2x` adaptive + flat HP shards; `10.8` shard AD or `18` shard AP when Shadowflame's `110` AP exceeds item AD), Q rank 5 (`120 + 100%` total AD), E rank 5 (`130 + 60%` AP `+ 20%` bonus AD). Note: Yasuo doubles crit chance (`3x Cloak` = `90%` crit, `IE` alone = `50%` crit, `IE + Phantom Dancer` = `100%` crit; `0` excess AD in all listed setups). Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted.

#### 14A: Passive Crit Damage (`190%`), IE, Randuin's, and Shadowflame

Use Yasuo E at `0` stacks (first dash) for `14-5` to `14-7`.

| Step  | Attacker items          | Dummy                | Hit       | Screen | Last hit | HP lost                                |
| ----- | ----------------------- | -------------------- | --------- | ------ | -------- | -------------------------------------- |
| 14-0  | No items (`0%` crit)    | plain                | AA        | 113    | 113      | 113                                    |
| 14-1  | `3x Cloak` (`90%` crit) | plain                | AA crit   | 215    | 215      | 215                                    |
| 14-2  | IE (`50%` crit)         | plain                | AA crit   | 411    | 411      | 411                                    |
| 14-3  | `3x Cloak` (`90%` crit) | Randuin (`75` armor) | AA crit   | 86     | 123      | 86                                     |
| 14-4  | IE (`50%` crit)         | Randuin (`75` armor) | AA crit   | 165    | 235      | 164                                    |
| 14-5  | Shadowflame             | plain (`< 40%` HP)   | E (magic) | 248    | 248      | from 368 to 120                        |
| 14-6  | Shadowflame + IE        | plain (`< 40%` HP)   | E (magic) | 279    | 279      | from 315 to 36                         |
| 14-6b | Shadowflame + IE        | plain (`< 40%` HP)   | E (magic) | 349    | 349      | from 315 to 1 (min, couldn't go lower) |
| 14-7  | Shadowflame + IE        | Randuin (`< 40%` HP) | E (magic) | 262    | 262      | from 479 to 217                        |

_\*`14-6b` (`349`) is `14-6` (`279.468`) with `1` stack of Yasuo E (`x 1.25` = `349.335`). Out of 4 attempts, 3 were `14-6` and 1 was `14-6b`._

#### 14B: Yasuo Q (`Steel Tempest`) - Crit Scaling, On-Hits, and Modifiers (2 Dummies)

Two identical dummies in a line (`D1` in front, `D2` directly behind) pierced by a single Q cast. When Screen / Last hit / HP lost were identical, a single value was recorded.

| Step  | Attacker items                      | Both dummies         | Hit            | D1 (Screen / Last hit / HP lost) | D2 (Screen / Last hit / HP lost) |
| ----- | ----------------------------------- | -------------------- | -------------- | -------------------------------- | -------------------------------- |
| 14-8  | No items (`0%` crit)                | plain                | Q1/Q2          | 233                              | 233                              |
| 14-9  | `3x Cloak` (`90%` crit)             | plain                | Q1/Q2 crit     | 335                              | 335                              |
| 14-10 | IE + Phantom Dancer (`100%` crit)   | plain                | Q1/Q2 crit     | 521*                             | 531                              |
| 14-11 | Wit's End + Sheen                   | plain                | Q1/Q2          | 335 phys + 45 magic / 381 / 380  | 233                              |
| 14-12 | Wit's End + Sheen                   | plain                | Q3 tornado     | 335 phys + 45 magic / 381 / 380  | 233                              |
| 14-13 | Shojin (`4` stacks)                 | plain                | Q1/Q2          | 278                              | 311/312/311                      |
| 14-14 | No items (`0%` crit)                | Steelcaps (`25` arm) | Q1/Q2          | 167/168/167                      | 186/187/186                      |
| 14-15 | No items (`0%` crit)                | Warden (`40` arm)    | Q1/Q2          | 151 (-15)/152/151                | 166/167/166                      |
| 14-16 | IE + Phantom Dancer (`100%` crit)   | Randuin (`75` arm)   | Q1/Q2 crit     | 213/304/212                      | 213/304/212                      |
| 14-17 | (optional) Sundered Sky (`0%` crit) | plain                | AA, then Q1/Q2 | 233                              | 233                              |
| 14-18 | (optional) Wit's End + Sheen        | plain                | EQ spin        | 335 phys + 45 magic / 381 / 380  | 233                              |

_\*`14-10` `D1` was recorded as `521` (confirmed typo for `531`; `120 + 188.3 x 2.185 = 531.436`). For Sheen tests, Q cast instantly activated and consumed Sheen. With Shojin (both Yasuo and Yone), hitting a single dummy let stacks keep ticking down, while hitting 2 dummies refreshed stacks. For `14-17`, Q did not proc Sundered Sky; recorded `233` is the Sundered Sky basic attack (`153.3 x 1.9 x 0.8 = 233.016`)._

---

### Block 15: Yone (Passive `50/50` Magic Split & Q `Mortal Steel`, Patch 26.24)

Yone level 18 (`96` base AD, `2x` adaptive + flat HP shards; `10.8` shard AD or `18` shard AP when Shadowflame's `110` AP exceeds item AD), Q rank 5 (`125 + 105%` total AD), W rank 5 (`50` base `+ 12%` target max HP, split `50%` physical / `50%` magic). Shares Yasuo's doubled crit chance and `0.95x` crit damage modifier. Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted.

#### 15A: Passive 1st AA vs 2nd AA (`50/50` Split), Crits, Resists, and Modifiers

| Step  | Attacker items          | Dummy                  | Hit                           | Screen (phys / magic / white) | Last hit      | HP lost                                                           |
| ----- | ----------------------- | ---------------------- | ----------------------------- | ----------------------------- | ------------- | ----------------------------------------------------------------- |
| 15-0  | No items (`0%` crit)    | plain                  | 1st AA, then 2nd AA           | 106, 53/53                    | 107, 107      | 106, 106                                                          |
| 15-1  | `3x Cloak` (`90%` crit) | plain                  | 1st AA crit, then 2nd AA crit | 203, 101/101                  | 203, 203      | 202, 202                                                          |
| 15-2  | IE (`50%` crit)         | plain                  | 1st AA crit, then 2nd AA crit | 397, 199/199                  | 397, 397      | 397, 397                                                          |
| 15-3  | No items (`0%` crit)    | `100` armor & `100` MR | 2nd AA                        | 53, 26/26                     | 53, 53        | 53, 53                                                            |
| 15-4  | Abyssal Mask            | plain                  | 2nd AA                        | 53/59                         | 113           | 113                                                               |
| 15-5  | Shojin (`4` stacks)     | plain                  | 2nd AA                        | 75/75                         | 152           | 151                                                               |
| 15-6  | No items (`0%` crit)    | Steelcaps (`25` armor) | 2nd AA                        | 38/48                         | 87            | 86                                                                |
| 15-7  | No items (`0%` crit)    | Warden (`40` armor)    | 2nd AA                        | 30/53 (-8)                    | 84            | 83                                                                |
| 15-8  | `3x Cloak` (`90%` crit) | Randuin (`75` armor)   | 2nd AA crit                   | 41/71                         | 151*          | 111                                                               |
| 15-9  | Shadowflame (`0%` crit) | plain (`< 40%` HP)     | 2nd AA                        | 48/48                         | 96            | from 227 to 131                                                   |
| 15-10 | Shadowflame + IE        | plain (`< 40%` HP)     | 2nd AA, 2nd AA crit, W        | 85/85, 187/187, 85/107        | 171, 374, 192 | from 291 to 120, unknown - dummy already at 1 hp, from 483 to 291 |
| 15-11 | Sheen                   | plain                  | 1st AA (SB), then 2nd AA (SB) | 202, 149/53                   | 202, 203      | 202, 202                                                          |

_\*`15-8` Last hit was recorded as `151` (confirmed typo for `159`; pre-Randuin sum is `57.977 + 101.460 = 159.437`). In `15-10`, Yone W started at `483` HP; its `85` physical half dropped the dummy to `398` HP (below `40%`), allowing Shadowflame + IE (`x 1.26`) to crit the `85` magic half for `107.1 -> 107`._

#### 15B: Yone Q (`Mortal Steel`) - Crit Scaling, On-Hits, and Modifiers (2 Dummies)

Same 2-dummy setup as `14B`. For `15-12`, Q was cast after a `1st AA` (while Yone's Azakana blade was primed for `2nd AA`), confirming Q stays `100%` physical.

| Step  | Attacker items                                | Both dummies         | Hit        | D1 (Screen / Last hit / HP lost)          | D2 (Screen / Last hit / HP lost) |
| ----- | --------------------------------------------- | -------------------- | ---------- | ----------------------------------------- | -------------------------------- |
| 15-12 | No items (`0%` crit)                          | plain                | Q1/Q2      | 237                                       | 237                              |
| 15-13 | `3x Cloak` (`90%` crit)                       | plain                | Q1/Q2 crit | 338                                       | 338                              |
| 15-14 | IE + Phantom Dancer (`100%` crit)             | plain                | Q1/Q2 crit | 542/542/541                               | 542/542/541                      |
| 15-15 | Wit's End + Sheen                             | plain                | Q1/Q2      | 333 phys + 45 magic/378/378               | 237/237/237                      |
| 15-16 | Wit's End + Sheen                             | plain                | Q3 wave    | 333 phys + 45 magic/378/378               | 237/237/237                      |
| 15-17 | Shojin (`4` stacks)                           | plain                | Q1/Q2      | 284                                       | 318/319/318                      |
| 15-18 | No items (`0%` crit)                          | Steelcaps (`25` arm) | Q1/Q2      | 170/171/170                               | 189/190/189                      |
| 15-19 | No items (`0%` crit)                          | Warden (`40` arm)    | Q1/Q2      | 154(-15)/154/154                          | 169                              |
| 15-20 | IE + Phantom Dancer (`100%` crit)             | Randuin (`75` arm)   | Q1/Q2 crit | 217/310/216                               | 217/310/216                      |
| 15-21 | IE + Phantom Dancer + Wit's End               | Randuin (`75` arm)   | Q1/Q2 crit | 217 phys + 45 magic / 355 / 261           | 217/310/216                      |
| 15-22 | IE + Phantom Dancer + Wit's End + Shadowflame | Randuin (`75` arm)   | Q1/Q2 crit | 207 phys + 53 magic, 349, from 478 to 218 | 207, 296, from 388 to 181        |

#### 15C: Follow-Up - Yone with Fiendhunter Bolts + Sundered Sky (`100%` crit)

Same level 18 Yone setup on a plain dummy with Fiendhunter Bolts (`Opening Barrage` active) and Sundered Sky.

| Attacker items              | Hit    | Screen                         | Last hit | HP lost |
| --------------------------- | ------ | ------------------------------ | -------- | ------- |
| Fiendhunter + Sundered + PD | 1st AA | 223 phys + 42 true             | 265      | 264     |
| Fiendhunter + Sundered + PD | 2nd AA | 112 phys + 112 magic + 42 true | 265      | 264     |
| Fiendhunter + Sundered + IE | 1st AA | 388 phys + 73 true             | 460      | 460     |
| Fiendhunter + Sundered + IE | 2nd AA | 194 phys + 194 magic + 73 true | 460      | 460     |

---

### Block 16: Senna (`160%` Crit Damage & Passive On-Hit, Patch 26.24)

Senna level 18 (`50` base AD, `0` Mist stacks, `2x` adaptive + flat HP shards; `10.8` shard AD or `18` shard AP when Shadowflame + Gunblade AP exceeds item AD). Magic item used in `16-4`/`16-5`: Hextech Gunblade. Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted.

#### 16A: Crit Damage, IE, Randuin's, Shadowflame, and Sundered Sky

| Step | Attacker items                | Dummy                | Hit     | Screen | Last hit | HP lost         |
| ---- | ----------------------------- | -------------------- | ------- | ------ | -------- | --------------- |
| 16-0 | No items (`0%` crit)          | plain                | AA      | 72     | 73       | 72              |
| 16-1 | `4x Cloak` (no IE)            | plain                | AA crit | 109    | 109      | 109             |
| 16-2 | IE                            | plain                | AA crit | 275    | 275      | 274             |
| 16-3 | `4x Cloak` (no IE)            | Randuin (`75` armor) | AA crit | 44     | 63       | 43              |
| 16-4 | Shadowflame + magic item      | plain (`< 40%` HP)   | magic   | 378    | 378      | from 739 to 360 |
| 16-5 | Shadowflame + IE + magic item | plain (`< 40%` HP)   | magic   | 397    | 397      | from 739 to 341 |
| 16-6 | Sundered Sky (`0%` crit)      | plain                | AA      | 149    | 149      | 149             |
| 16-7 | Sundered Sky + IE             | Randuin              | AA      | 117    | 167      | 116             |

_Notes: For 16-4 and 16-5 dummy was at 2000 hp and gunblade zapped for 315 per zap to get it this low._

#### 16B: Senna Passive `20% AD` Modifiers (Follow-Up)

Same setup (Senna level 18, `0` Mist stacks, `2x` adaptive + flat HP). For `16-11`, Warden's Mail's negative white popup is included in `Screen`. For `16-12`, recorded the secondary dummy (`D2`, bolt hit). For `16-13`, cast R then recorded both a forced non-crit hit and a natural crit hit (including the white true-damage popup).

| Step  | Attacker items         | Dummy                    | Hit                                     | Screen                   | Last hit  | HP lost   |
| ----- | ---------------------- | ------------------------ | --------------------------------------- | ------------------------ | --------- | --------- |
| 16-8  | Shojin (`4` stacks)    | plain                    | AA                                      | 129                      | 129       | 129       |
| 16-9  | Hexoptics (`500+` rng) | plain                    | non-crit AA                             | 150                      | 151       | 150       |
| 16-10 | BF Sword               | Steelcaps (`25` armor)   | AA                                      | 88                       | 89        | 88        |
| 16-11 | No items               | Warden's Mail (`40` arm) | AA                                      | 43 (-9)                  | 43        | 43        |
| 16-12 | Runaan's Hurricane     | 2 plain dummies          | non-crit AA (D2 bolt)                   | 48                       | 49        | 48        |
| 16-13 | Fiendhunter Bolts + IE | plain                    | after R: forced non-crit / natural crit | 225 / 275 phys + 37 true | 225 / 312 | 225 / 312 |

---

### Block 17: Jhin (`-25%` Crit Damage, 4th Shot, R, and Q, Patch 26.24)

Jhin level: 18. Q rank: 5. E rank: 5. R rank: 3. Shards: 2x adaptive + flat hp. Plain dummy (`0` armor, `0` MR, `1000` HP) unless noted.

#### 17A: Regular Crits (Shots 1 to 3) and Shadowflame (Jhin E)

| Step | Attacker items       | Dummy                           | Hit                | Screen | Last hit | HP lost          |
| ---- | -------------------- | ------------------------------- | ------------------ | ------ | -------- | ---------------- |
| 17-0 | No items (`0%` crit) | plain                           | AA (shot 1-3)      | 211    | 211      | 211              |
| 17-1 | `4x Cloak` (no IE)   | plain                           | AA crit (shot 1-3) | 363    | 363      | 362              |
| 17-2 | IE                   | plain                           | AA crit (shot 1-3) | 584    | 584      | 583              |
| 17-3 | `4x Cloak` (no IE)   | Randuin (`75` armor)            | AA crit (shot 1-3) | 145    | 207      | 145              |
| 17-4 | Shadowflame          | plain (3000 max HP, `< 40%` HP) | E (magic)          | 747    | 747      | from 1133 to 385 |
| 17-5 | Shadowflame + IE     | plain (5000 max HP, `< 40%` HP) | E (magic)          | 976    | 976      | from 1903 to 927 |

#### 17B: Jhin 4th Shot (Full HP and Damaged Dummy)

| Step  | Attacker items                    | Dummy (max HP / armor)                  | Dummy HP before -> after | Screen              | Last hit | HP lost                    |
| ----- | --------------------------------- | --------------------------------------- | ------------------------ | ------------------- | -------- | -------------------------- |
| 17-6  | No items (`0%` crit)              | plain (`1000` HP, full HP)              | 1000 -> 684              | 317                 | 317      | 316                        |
| 17-7  | No items (`0%` crit)              | plain (`5000` HP, low HP)               | 4367 -> 3892             | 475                 | 475      | check from before after hp |
| 17-7b | No items (`0%` crit)              | plain (`5000` HP, low HP)               | 2943 -> 2112             | 831                 | 831      |                            |
| 17-8  | IE                                | plain (`5000` HP, low HP)               | 1580 -> 140              | 1439                | 1439     |                            |
| 17-8b | IE                                | plain (`5000` HP, low HP)               | 3360 -> 2366             | 994                 | 994      |                            |
| 17-9  | No items (`0%` crit)              | Randuin (`5350` HP, `75` armor, low HP) | 4464 -> 4249             | 215                 | 308      |                            |
| 17-9b | No items (`0%` crit)              | Randuin (`5350` HP, `75` armor, low HP) | 1785 -> 1302             | 483                 | 690      |                            |
| 17-24 | Shojin (`4` stacks)               | plain (`5000` HP, low HP)               | 4173 -> 3552             | 621                 | 621      |                            |
| 17-25 | Actualizer (active on)            | plain (`5000` HP, low HP)               | 3876 -> 3302             | 574                 | 574      |                            |
| 17-26 | Hexoptics (`500+` range)          | plain (`5000` HP, low HP)               | 3815 -> 2981             | 834                 | 834      |                            |
| 17-27 | No items                          | Steelcaps (`5000` HP, `25` arm, low)    | 4545 -> 4234             | 310                 | 310      |                            |
| 17-28 | Fiendhunter Bolts (cast R -> 4th) | plain (`5000` HP, low HP)               | 3898 -> 3122             | 674 phys + 101 true | 775      |                            |

#### 17C: Jhin R (`Curtain Call`) - Missing HP Scaling and 4th Shot Crit

| Step   | Attacker items                    | Dummy (max HP / armor)                | Hit      | Dummy HP before -> after | Screen | Last hit | HP lost |
| ------ | --------------------------------- | ------------------------------------- | -------- | ------------------------ | ------ | -------- | ------- |
| 17-10  | No items (`0%` crit)              | plain (`1000` HP, full HP)            | R shot 1 | 1000 -> 756              | 244    | 245      |         |
| 17-11  | No items (`0%` crit)              | plain (`1000` HP, damaged)            | R shot 1 | 685 -> 208               | 476    | 476      |         |
| 17-12  | No items (`0%` crit)              | plain (`1000` HP, full HP)            | R shot 4 | 1000 -> 511              | 490    | 490      |         |
| 17-13  | No items (`0%` crit)              | plain (`4000` HP, damaged)            | R shot 4 | 3756 -> 3176             | 579    | 579      |         |
| 17-13b | No items (`0%` crit)              | plain (`4000` HP, damaged)            | R shot 4 | 3123 -> 2311             | 812    | 812      |         |
| 17-14  | IE                                | plain (`4000` HP, full HP)            | R shot 4 | 4000 -> 3364             | 636    | 636      |         |
| 17-14b | IE                                | plain (`4000` HP, damaged)            | R shot 4 | 2987 -> 1866             | 1120   | 1120     |         |
| 17-15  | No items (`0%` crit)              | Randuin (`1350` HP, `75` armor, full) | R shot 4 | (skipped; covered below) |        |          |         |
| 17-16  | IE                                | Randuin (`1350` HP, `75` armor, full) | R shot 4 | 1350 -> 1096             | 254    | 364      |         |
| 17-17  | IE                                | Randuin (`4350` HP, full)             | R shot 4 | 4350 -> 4096             | 254    | 364      |         |
| 17-18  | IE                                | Randuin (`4350` HP, damaged)          | R shot 4 | 3823 -> 3476             | 347    | 496      |         |
| 17-19  | IE + Shojin 4 + stacked Riftmaker | Randuin (`1350` HP, full)             | R shot 4 | 1350 -> 1026             | 324    | 463      |         |
| 17-20  | IE + Shojin 4 + stacked Riftmaker | Randuin (`4350` HP, damaged)          | R shot 4 | 3658 -> 3179             | 479    | 685      |         |

#### 17D: Jhin Q (`Dancing Grenade`) - Bounce Kill Amp

| Step  | Attacker items | Target      | Kills before hit | Screen                                               | Last hit | HP lost |
| ----- | -------------- | ----------- | ---------------- | ---------------------------------------------------- | -------- | ------- |
| 17-21 | No items       | plain dummy | 0 (direct Q)     | 300                                                  | 300      | 300     |
| 17-22 | No items       | plain dummy | 2                | 510 (minion 1 = 300, minion 2 = 405)                 | 510      | 510     |
| 17-23 | Shojin 4       | plain dummy | 3                | 799 (minion 1 = 389, minion 2 = 526, minion 3 = 662) | 799      | 799     |

_Notes: `17-15` was skipped because `17-16` to `17-20` already cover Randuin's `-30%` cut on R shot 4 and `17-12`/`17-13` already cover the non-IE `200%` multiplier. In `17-17` and `17-18`, the original header listed `4000` HP (excluding Randuin's `+350` HP); corrected here to `4350`. Minions in `17D` had `0` resists._
