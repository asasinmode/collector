import type IEkko from '@lolcalc/data/files/champion/Ekko.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Ekko', typeof IEkko, 'passive'>()({
			meta: {
				ThreeHitDamage: VariableType.magic,
			},
			uninteresting: ['SpeedDuration', 'LockoutTime', 'MonsterMod'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Ekko', typeof IEkko, 'q'>()({
			meta: {
				InitialDamage: VariableType.magic,
				RecallDamage: VariableType.magic,
				SlowPercent: VariableType.affectedBySlowResist,
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Ekko', typeof IEkko, 'w'>()({
			known: {
				MissingHealthDamage: [],
			},
			calculate(self, target) {
				let MissingHealthDamage = Number.NaN;
				const healthThreshold = readAbilityVar(self, 'w', 'BelowHealthThreshold');
				if (healthThreshold !== undefined) {
					const targetCurrentHP = target ? Math.min(target.stats.value.total.hp, target.currentHealth.value) : 0;
					if (targetCurrentHP / (target?.stats.value.total.hp || 1) <= healthThreshold) {
						const percentDamage = readAbilityVar(self, 'w', 'MissingHealthPercent');
						if (percentDamage !== undefined) {
							MissingHealthDamage = percentDamage * ((target?.stats.value.total.hp ?? 0) - targetCurrentHP);
						}
					} else {
						MissingHealthDamage = 0;
					}
				}

				return {
					MissingHealthDamage,
				};
			},
			meta: {
				MissingHealthDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
				SlowPercent: VariableType.affectedBySlowResist,
				StunDuration: VariableType.affectedByTenacity,
				TotalShield: VariableType.shield,
			},
			uninteresting: ['BelowHealthThreshold', 'SlowZoneDuration', 'OnHitMinMinionDamage', 'OnHitMaxMinionDamage'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Ekko', typeof IEkko, 'e'>()({
			meta: {
				TotalDamage: VariableType.magic,
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Ekko', typeof IEkko, 'r'>()({
			meta: {
				TotalDamage: VariableType.magic,
				TotalBaseHeal: VariableType.heal,
			},
			uninteresting: ['PercentHealAmpPerPercentMissingHealth'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self, 'passive', 'BonusMS', { level: self.level.value });
					if (ms !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Ekko'>;
