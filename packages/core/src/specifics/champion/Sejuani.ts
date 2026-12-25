import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type ISejuani from '@lolcalc/data/files/champion/Sejuani.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { applyPostTotalResists, clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveActive: clampInt(self.internalData.value.isPassiveActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Sejuani', typeof ISejuani, 'passive'>()({
			known: {
				StunnedTargetDamage: [],
			},
			calculate(self, target) {
				const procDamage = readAbilityVar(self, 'passive', 'PercentHPDamage');
				return {
					StunnedTargetDamage: {
						value: procDamage !== undefined ? procDamage * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				StunnedTargetDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
			},
			uninteresting: ['PercentHPDamage', 'EpicMonsterCap', 'FrostArmorDuration'],
		}),
	},
	w: {
		dataOverrides: {
			isImmobilizing: false,
		},
	},
	calculateHooks: {
		preShred: {
			handler(self, { totalStats, totalPreMultipliersStats, championPassiveStats, bonusStats, itemPassivesStats, itemTotalStats, dragonStatMultipliers, totalMultipliersStats, dragonStats }, { variables, pipeline }) {
				if (!self.internalData.value.isPassiveActive) {
					return;
				}

				const passiveParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					allAbilitiesVariants: self.allAbilityVariants.value,
					damageSource: { stats: { value: { bonus: bonusStats } } } as DamageSource,
				};

				const passiveArmor = championAbilityVariableValue('TotalArmorTooltip', passiveParams);
				const passiveMR = championAbilityVariableValue('TotalMRTooltip', passiveParams);
				if (typeof passiveArmor.value !== 'number' || typeof passiveMR.value !== 'number') {
					console.warn('[CHAMPION_SPECIFICS sejuani] failed to calculate passive resists', passiveArmor, passiveMR);
					return;
				}

				const armorConst = passiveArmor.calculatesFrom?.[0]?.value ?? 0;
				const armorPercent = passiveArmor.calculatesFrom?.[1]?.value ?? 0;
				const mrConst = passiveMR.calculatesFrom?.[0]?.value ?? 0;
				const mrPercent = passiveMR.calculatesFrom?.[1]?.value ?? 0;
				if (typeof armorConst !== 'number' || typeof armorPercent !== 'number' || typeof mrConst !== 'number' || typeof mrPercent !== 'number') {
					console.warn('[CHAMPION_SPECIFICS sejuani] failed to calculate passive resists calculate froms', passiveArmor.calculatesFrom, passiveMR.calculatesFrom);
					return;
				}

				const armorMultBase = bonusStats.armor - (variables.jakShoArmor ?? 0) - (dragonStats.armor ?? 0);
				const mrMultBase = bonusStats.magicResist - (variables.jakShoMagicResist ?? 0) - (dragonStats.magicResist ?? 0);

				/* rounding is sus but it matches the test cases from the game */
				const armor = Math.round(armorConst + armorPercent * armorMultBase);
				const mr = Math.round(mrConst + mrPercent * mrMultBase);

				applyPostTotalResists(armor, mr, { championPassiveStats, totalPreMultipliersStats, totalMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers, bonusStats, totalStats }, { variables, pipeline });
			},
		},
	},
} satisfies IChampionSpecific<'Sejuani'>;
