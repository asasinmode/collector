import type IViktor from '@lolcalc/data/files/champion/Viktor.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables } from './shared.ts';

const passiveUpgradesMask = 2 ** 4 - 1;

export default {
	setupData(self) {
		let passiveAbilityUpgradesMask = clampInt(self.internalData.value.passiveAbilityUpgradesMask, passiveUpgradesMask);

		/* unevolve R if not all basic are evolved */
		const rBit = 1 << 3;
		const notAllEvolved = (passiveAbilityUpgradesMask & (rBit - 1)) !== rBit - 1;
		if (notAllEvolved) {
			passiveAbilityUpgradesMask &= ~rBit;
		}

		return {
			passiveAbilityUpgradesMask,
		};
	},
	passive: {
		variables: defineChampionVariables<'Viktor', typeof IViktor, 'passive'>()({
			uninteresting: ['EvolutionStackBreakpoint', 'MinionStacks', 'CannonStacks', 'ChampionStacks'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Viktor', typeof IViktor, 'q'>()({
			meta: {
				TotalMissileDamage: VariableType.magic,
				ShieldLevelScaling: VariableType.shield,
				AttackTotalDMG: VariableType.magic,
				TotalAugmentedShieldValue: VariableType.shield,
			},
			uninteresting: ['BuffDuration', 'AugmentMoveSpeedBonus'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Viktor', typeof IViktor, 'w'>()({
			meta: {
				SlowPotency: VariableType.affectedBySlowResist,
				StunDuration: VariableType.affectedByTenacity,
				AugmentSlow: VariableType.affectedBySlowResist,
			},
			uninteresting: ['FieldDuration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Viktor', typeof IViktor, 'e'>()({
			meta: {
				LaserDamage: VariableType.magic,
				AftershockDamage: VariableType.magic,
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Viktor', typeof IViktor, 'r'>()({
			meta: {
				InitialBurstDamage: VariableType.magic,
				SubsequentBurstDamage: VariableType.magic,
			},
			uninteresting: ['StormDuration', 'AugmentBoost', 'Tooltip_DurationExtension', 'MaxGrowths'],
		}),
	},
} satisfies IChampionSpecific<'Viktor'>;
