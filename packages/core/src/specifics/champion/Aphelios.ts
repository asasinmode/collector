import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type IAphelios from '@lolcalc/data/files/champion/Aphelios.json';
import type { IChampion } from '@lolcalc/data/types.js';
import type { UnwrapRef } from 'vue';
import { watch } from 'vue';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export type IApheliosWeapon = 'calibrum' | 'severum' | 'gravitum' | 'infernum' | 'crescendum';

/* `effectsMeta.ts` and `effect.ts` (`damageSourceOverrides.abilityVariants.q`) hardcode the gravitum index as 2; keep them in sync if it changes */
const WEAPON_NAME_TO_VARIANT_INDEX = {
	calibrum: 0,
	severum: 1,
	gravitum: 2,
	infernum: 3,
	crescendum: 4,
} satisfies Record<IApheliosWeapon, number>;
const WEAPON_VARIANT_INDEX_TO_NAME = ['calibrum', 'severum', 'gravitum', 'infernum', 'crescendum'] satisfies IApheliosWeapon[];
/** stringtable indexes are different from the actual weapon order - `apheliosgun_name_1` is for calibrum and so */
const WEAPON_NAME_TO_STRINGTABLE_INDEX = {
	calibrum: 1,
	severum: 2,
	infernum: 3,
	crescendum: 4,
	gravitum: 5,
} satisfies Record<IApheliosWeapon, number>;

function weaponStringtableIndex(variantIndex: number): number {
	return WEAPON_NAME_TO_STRINGTABLE_INDEX[WEAPON_VARIANT_INDEX_TO_NAME[variantIndex]!];
}

function nextWeapon(afterIndex: number, usedIndexes: number[]): number {
	let rv = (afterIndex + 1) % WEAPON_VARIANT_INDEX_TO_NAME.length;

	while (usedIndexes.includes(rv)) {
		rv = (rv + 1) % WEAPON_VARIANT_INDEX_TO_NAME.length;
	}

	return rv;
}

function calculateQGravitumSlow(champion: IChampion, progress: number) {
	const slow = readAbilityVar(champion, 'q', 'SlowAmountInitial', { variantIndex: WEAPON_NAME_TO_VARIANT_INDEX.gravitum });
	const minSlow = readAbilityVar(champion, 'q', '{dec81e53}', { variantIndex: WEAPON_NAME_TO_VARIANT_INDEX.gravitum });
	if (slow !== undefined && minSlow !== undefined) {
		return progress === 1 ? minSlow * 100 : minSlow * 100 + (slow - minSlow) * progress;
	}
	return Number.NaN;
}

function qGravitumSlowApplicable(variantIndexes: UnwrapRef<DamageSource['abilityVariantsIndexes']>): boolean {
	return variantIndexes.q === WEAPON_NAME_TO_VARIANT_INDEX.gravitum || variantIndexes.w === WEAPON_NAME_TO_VARIANT_INDEX.gravitum;
}

export default {
	WEAPON_NAME_TO_VARIANT_INDEX,
	WEAPON_VARIANT_INDEX_TO_NAME,
	WEAPON_NAME_TO_STRINGTABLE_INDEX,
	setupData(self) {
		const abilityVariantsIndexes = self.abilityVariantsIndexes.value;

		abilityVariantsIndexes.q ??= WEAPON_NAME_TO_VARIANT_INDEX.calibrum;
		const usedIndexes: number[] = [abilityVariantsIndexes.q];

		abilityVariantsIndexes.w ??= WEAPON_NAME_TO_VARIANT_INDEX.severum;
		if (abilityVariantsIndexes.w === abilityVariantsIndexes.q) {
			abilityVariantsIndexes.w = nextWeapon(abilityVariantsIndexes.q, usedIndexes);
		}
		usedIndexes.push(abilityVariantsIndexes.w);

		abilityVariantsIndexes.e ??= WEAPON_NAME_TO_VARIANT_INDEX.gravitum;
		if (abilityVariantsIndexes.e === abilityVariantsIndexes.q || abilityVariantsIndexes.e === abilityVariantsIndexes.w) {
			abilityVariantsIndexes.e = nextWeapon(abilityVariantsIndexes.e, usedIndexes);
		}
		usedIndexes.push(abilityVariantsIndexes.e);

		let lastRotatedVariantIndex: number = self.internalData.value.lastRotatedVariantIndex ?? WEAPON_NAME_TO_VARIANT_INDEX.crescendum;
		if (usedIndexes.includes(lastRotatedVariantIndex)) {
			lastRotatedVariantIndex = nextWeapon(abilityVariantsIndexes.e + 1, usedIndexes);
		}

		return {
			lastRotatedVariantIndex,
			gravitumSlowProgress: clampInt(self.internalData.value.gravitumSlowProgress, 100),
			_watchHandles: [
				watch(
					self.level,
					() => {
						self.abilityLevels.value.r = Math.floor((self.level.value - 1) / 5);
					},
					{ immediate: true },
				),
			],
		};
	},
	passive: {
		variables: defineChampionVariables<'Aphelios', typeof IAphelios, 'passive'>()({
			known: {
				AttackDamage: [],
				AttackSpeed: [],
				ArPenBonus: [],
				f1: [1, 2, 3, 4, 5],
				f2: [],
				f3: [],
				f4: [],
				f5: [],
			},
			calculate(self) {
				const { q: qVariant, w: wVariant, e: eVariant } = self.abilityVariantsIndexes.value;

				const f1 = weaponStringtableIndex(qVariant);
				const f2 = weaponStringtableIndex(wVariant);
				const f3 = weaponStringtableIndex(eVariant);
				const f5 = weaponStringtableIndex(self.internalData.value.lastRotatedVariantIndex);

				const fourthWeaponIndex = 4 ^ qVariant ^ wVariant ^ eVariant ^ self.internalData.value.lastRotatedVariantIndex;
				const f4 = weaponStringtableIndex(fourthWeaponIndex);

				return {
					AttackDamage: {
						value: self.stats.value.championPassive.attackDamage,
					},
					AttackSpeed: {
						value: self.stats.value.championPassive.bonusAttackSpeedPercent,
					},
					ArPenBonus: {
						value: self.stats.value.championPassive.lethality,
					},
					f1: { value: f1 },
					f2: { value: f2 },
					f3: { value: f3 },
					f4: { value: f4 },
					f5: { value: f5 },
				};
			},
			meta: {
				AttackSpeed: {
					isPercentage: true,
					multiplier: 100,
				},
			},
			uninteresting: ['AttackDamageMax', 'AttackSpeedMax', 'ArPenBonusMax', 'f1', 'f2', 'f3', 'f4', 'f5'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Aphelios', typeof IAphelios, 'q'>()({
			known: {
				/* each weapon's stringtable variant index */
				f1: [1, 2, 3, 4, 5],
				f3: [1, 2, 3, 4, 5],
				/* also 0, gravitum has "this weapon does not use offhand" */
				f5: [0, 1, 2, 3, 4, 5],
				/* array of 12, 13, ..., 21, 23, ..., 53, 54 - no 2 repeated numbers like 11, 22 */
				f7: Array.from({ length: 5 }, (_, i) => i + 1).flatMap((i) => Array.from({ length: 5 }, (_, j) => (i === j + 1 ? undefined : `${i}${j + 1}`)).filter(Boolean)) as string[],
			},
			calculate(self) {
				/* check e variables for more details on what's going on with indexes */
				const { q, w } = self.abilityVariantsIndexes.value;

				const mainWeaponIndex = weaponStringtableIndex(q);
				const offhandWeaponIndex = weaponStringtableIndex(w);
				/* offhand weapon reminder in rules, gravitum special case as it doesnt use offhand */
				const f5: number = q === WEAPON_NAME_TO_VARIANT_INDEX.gravitum ? 0 : offhandWeaponIndex;

				return {
					f1: { value: mainWeaponIndex },
					f3: { value: mainWeaponIndex },
					f5: { value: f5 },
					f7: {
						value: `${mainWeaponIndex}${offhandWeaponIndex}`,
					},
				};
			},
		}),
		derivedGravitumSlow: ((progress, self): number => {
			return self?.effectsOntoTargetVars.value.apheliosGravitumSlow ?? calculateQGravitumSlow(self.champion.value!, progress);
		}) satisfies IDeriveProgressFn,
		calculateGravitumSlow: calculateQGravitumSlow,
		gravitumSlowApplicable: qGravitumSlowApplicable,
	},
	e: {
		variables: defineChampionVariables<'Aphelios', typeof IAphelios, 'e'>()({
			staticKnown: {
				/* "[main|next|offhand] weapons" text */
				f1: [1, 2, 3],
				/* seem to be variants for the same thing f1 is */
				f2: [1, 2, 3],
				/* each weapon's stringtable indexes */
				f3: [1, 2, 3, 4, 5],
			},
		}),
		...Object.fromEntries(
			Array.from({ length: 5 }, (_, i) => [
				i,
				{
					variables: defineChampionVariables<'Aphelios', typeof IAphelios, 'e'>()({
						known: {
							f1: [],
							f2: [],
							f3: [],
						},
						calculate(self) {
							const { q, w, e } = self.abilityVariantsIndexes.value;

							const stringtableIndex = weaponStringtableIndex(i);

							return {
								/* 1 - main, 2 - offhand, 3 - next. The numbers are for stringtable. The ability indexes of q/w/e are used in Aphelios' abilities component */
								f1: { value: i === e ? 3 : i === w ? 2 : 1 },
								/* when it's main hand weapon, a more detailed description is displayed and the stringtable key is under `1`. If offhand/next, less details - 2 */
								f2: { value: q === i ? 1 : 2 },
								f3: { value: stringtableIndex },
							};
						},
					}),
				},
			]),
		),
	},
	r: {
		variables: defineChampionVariables<'Aphelios', typeof IAphelios, 'r'>()({
			known: {
				f1: [1, 2, 3, 4, 5],
			},
			calculate(self) {
				const { q: qVariant } = self.abilityVariantsIndexes.value;
				const qVariantIndex = weaponStringtableIndex(qVariant);

				return {
					f1: { value: qVariantIndex },
				};
			},
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const { q, w, e } = self.abilityLevels.value;
				const adPerRank = readAbilityVar(self, 'passive', 'ADPerRank');
				if (adPerRank !== undefined) {
					championPassiveStats.attackDamage = adPerRank * q;
				}

				const asPerRank = readAbilityVar(self, 'passive', 'ASPerRank');
				if (asPerRank !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent = asPerRank * w;
				}

				const lethalityPerRank = readAbilityVar(self, 'passive', 'APPerRank');
				if (lethalityPerRank !== undefined) {
					championPassiveStats.lethality = lethalityPerRank * e;
				}

				if (self.abilityVariantsIndexes.value.q === WEAPON_NAME_TO_VARIANT_INDEX.calibrum) {
					const bonusRange = readAbilityVar(self, 'q', 'BonusRange', { variantIndex: WEAPON_NAME_TO_VARIANT_INDEX.calibrum });
					if (bonusRange !== undefined) {
						championPassiveStats.attackRange = bonusRange;
					}
				}
			},
		},
	},
	effectOntoTargetVars(self, vars) {
		if (qGravitumSlowApplicable(self.abilityVariantsIndexes.value)) {
			vars.apheliosGravitumSlow = calculateQGravitumSlow(self.champion.value!, self.internalData.value.gravitumSlowProgress);
		}
	},
} satisfies IChampionSpecific<'Aphelios'>;
