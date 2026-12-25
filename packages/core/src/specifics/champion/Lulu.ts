import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type ILulu from '@lolcalc/data/files/champion/Lulu.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { EffectObjectName, VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IExtraOnValueUpdate } from '../index.ts';
import { apSnapshotControls, clampInt, defineChampionVariables, readAbilityVar, snapshotStat } from './shared.ts';

function calculateWBuff(champion: IChampion, abilityLevel: number, totalAP: number): [bonusMS: number, bonusAS: number] {
	const bonusMS = readAbilityVar(champion, 'w', 'TotalMS', { abilityLevel, stats: { total: { abilityPower: totalAP } } });
	const bonusAS = readAbilityVar(champion, 'w', 'ASBonus', { abilityLevel });
	return [bonusMS ?? Number.NaN, bonusAS ?? Number.NaN];
}

function calculatePixOnHitDamage(luluChampion: IChampion, source?: DamageSource): [damage: number, ticks: number] {
	const onHitDamage = readAbilityVar(luluChampion, 'passive', 'CombinedDamage', { damageSource: source });
	const bolts = readAbilityVar(luluChampion, 'passive', 'NumberOfBolts', { damageSource: source });

	if (onHitDamage !== undefined && bolts !== undefined) {
		return [onHitDamage, bolts];
	}
	return [Number.NaN, 1];
}

function calculateRBonusHP(champion: IChampion, abilityLevel: number, totalAP: number): number {
	return readAbilityVar(champion, 'r', 'TotalBonusHealth', { abilityLevel, stats: { total: { abilityPower: totalAP } } }) ?? Number.NaN;
}

export default {
	setupData(self) {
		return {
			wSnapshotAP: snapshotStat(self.internalData.value.wSnapshotAP),
			applyE: clampInt(self.internalData.value.applyE, 1),
			rSnapshotAP: snapshotStat(self.internalData.value.rSnapshotAP),
		};
	},
	passive: {
		variables: defineChampionVariables<'Lulu', typeof ILulu, 'passive'>()({
			known: {
				BoltDamage: [],
			},
			calculate(self) {
				return {
					BoltDamage: championAbilityVariableValue('TotalDamage', {
						abilityKey: 'passive',
						abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
						damageSource: self,
					}),
				};
			},
			meta: {
				CombinedDamage: {
					type: VariableType.magic,
					modifyMeta(params) {
						const bolts = championAbilityVariableValue('NumberOfBolts', params);
						if (typeof bolts.value === 'number') {
							return { source: 'abilityOnHit', ticks: bolts.value };
						}
						console.warn('[CHAMPION_SPECIFICS lulu] failed to resolve passive ticks', bolts);
						return { source: 'abilityOnHit' };
					},
				},
				BoltDamage: {
					isCustom: true,
					type: VariableType.magic,
					modifyMeta: {
						source: 'abilityOnHit',
					},
				},
			},
		}),
	},
	q: {
		variables: defineChampionVariables<'Lulu', typeof ILulu, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				BonusMissileDamage: {
					type: VariableType.magic,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['MinionMod'],
		}),
	},
	w: {
		calculateBuff: calculateWBuff,
		effectControls: apSnapshotControls<'Lulu'>('wSnapshotAP', EffectObjectName.luluWBuff),
		variables: defineChampionVariables<'Lulu', typeof ILulu, 'w'>()({
			meta: {
				CCDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['MSDuration', 'SlowAmount'],
		}),
	},
	e: {
		calculateOnHitDamage: calculatePixOnHitDamage,
		onComponentUpdateValue: ((value, self) => {
			if (value) {
				const effect = self.getEffect(EffectObjectName.luluEPixsAssistance)?.[0];
				if (effect) {
					effect.data.value[0] = 0;
				}
			}
		}) as IExtraOnValueUpdate,
		variables: defineChampionVariables<'Lulu', typeof ILulu, 'e'>()({
			meta: {
				TotalShield: {
					type: VariableType.shield,
				},
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['PixOnAllyDuration', 'ShieldDuration', 'PixOnEnemyDuration'],
		}),
	},
	r: {
		calculateBonusHP: calculateRBonusHP,
		effectControls: apSnapshotControls<'Lulu'>('rSnapshotAP', EffectObjectName.luluRWildGrowth),
		variables: defineChampionVariables<'Lulu', typeof ILulu, 'r'>()({
			meta: {
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['KnockbackDuration', 'BuffDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { pipeline }) {
				const { wSnapshotAP } = self.internalData.value;
				if (wSnapshotAP === undefined) {
					return;
				}

				const [bonusMS, bonusAS] = calculateWBuff(self.champion.value!, self.abilityLevels.value.w, wSnapshotAP);
				if (!Number.isNaN(bonusMS)) {
					pipeline.totalBonusPercentMoveSpeed += bonusMS;
				}
				if (!Number.isNaN(bonusAS)) {
					championPassiveStats.bonusAttackSpeedPercent = (championPassiveStats.bonusAttackSpeedPercent ?? 0) + bonusAS;
				}
			},
		},
		preBonus: {
			handler(self, { championPassiveStats, itemPassivesStats, itemTotalStats }, { variables, pipeline }) {
				const { rSnapshotAP } = self.internalData.value;
				if (rSnapshotAP === undefined) {
					return;
				}

				const bonusHP = calculateRBonusHP(self.champion.value!, self.abilityLevels.value.r, rSnapshotAP);
				if (!Number.isNaN(bonusHP)) {
					championPassiveStats.hp = (championPassiveStats.hp ?? 0) + bonusHP;
					if (pipeline.riftmakerBonusHPToAP) {
						const ap = bonusHP * pipeline.riftmakerBonusHPToAP;
						itemPassivesStats.abilityPower += ap;
						itemTotalStats.abilityPower += ap;
						variables.riftmakerVoidInfusion! += ap;
						pipeline.apMultipliersBase += ap;
					}
				}
			},
		},
	},
	basicAttackVars(self, { onHit }) {
		if (self.internalData.value.applyE) {
			const [onHitDamage, ticks] = calculatePixOnHitDamage(self.champion.value!, self);
			if (!Number.isNaN(onHitDamage)) {
				onHit.push({ type: VariableType.magic, value: onHitDamage, modifyMeta: { source: 'abilityOnHit', ticks }, primaryTargetOnly: true });
			}
		}
	},
} satisfies IChampionSpecific<'Lulu'>;
