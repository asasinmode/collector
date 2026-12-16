import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import { STAT_ICON } from '@lolcalc/data';
import type ILulu from '@lolcalc/data/files/champion/Lulu.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { EffectObjectName, VariableType } from '@lolcalc/shared';
import { clamp, roundNumber } from '@lolcalc/shared/utils.ts';
import { computed } from 'vue';
import type { IChampionSpecific } from '../champion.ts';
import type { IEffectControlsProps, IExtraOnValueUpdate } from '../index.ts';
import { defineChampionVariables } from './shared.ts';

function calculateWBuff(champion: IChampion, abilityLevel: number, totalAP: number): [bonusMS: number, bonusAS: number] {
	const abilityVariant = champion.abilities.w.variants[0]!;
	const bonusMS = championAbilityVariableValue('TotalMS', {
		abilityKey: 'w',
		abilityVariant,
		abilityLevel,
		damageSource: { stats: { value: { total: { abilityPower: totalAP } } } } as DamageSource,
	});
	const bonusAS = championAbilityVariableValue('ASBonus', {
		abilityKey: 'w',
		abilityVariant,
		abilityLevel,
	});

	if (typeof bonusMS.value !== 'number') {
		console.warn('[CHAMPION_SPECIFICS lulu] failed to calculate W bonus MS', bonusMS);
	}
	if (typeof bonusAS.value !== 'number') {
		console.warn('[CHAMPION_SPECIFICS lulu] failed to calculate W bonus AS', bonusAS);
	}

	return [typeof bonusMS.value === 'number' ? bonusMS.value : Number.NaN, typeof bonusAS.value === 'number' ? bonusAS.value : Number.NaN];
}

function calculatePixOnHitDamage(luluChampion: IChampion, source?: DamageSource): [damage: number, ticks: number] {
	const params: IGameVariableValueParameters['championAbility'] = {
		abilityKey: 'passive',
		abilityVariant: luluChampion.abilities.passive.variants[0]!,
		damageSource: source,
	};
	const onHitDamage = championAbilityVariableValue('CombinedDamage', params);
	const bolts = championAbilityVariableValue('NumberOfBolts', params);

	if (typeof onHitDamage.value === 'number' && typeof bolts.value === 'number') {
		return [onHitDamage.value, bolts.value];
	}

	console.warn('[CHAMPION_SPECIFICS lulu] failed to calculate Pix on-hit damage', onHitDamage, bolts);
	return [Number.NaN, 1];
}

function calculateRBonusHP(champion: IChampion, abilityLevel: number, totalAP: number): number {
	const bonusHP = championAbilityVariableValue('TotalBonusHealth', {
		abilityKey: 'r',
		abilityVariant: champion.abilities.r.variants[0]!,
		abilityLevel,
		damageSource: { stats: { value: { total: { abilityPower: totalAP } } } } as DamageSource,
	});

	if (typeof bonusHP.value === 'number') {
		return bonusHP.value;
	}

	console.warn('[CHAMPION_SPECIFICS lulu] failed to calculate R bonus HP', bonusHP);
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			wSnapshotAP: self.internalData.value.wSnapshotAP !== undefined ? Math.max(0, self.internalData.value.wSnapshotAP) : undefined,
			applyE: clamp(0, Math.round(self.internalData.value.applyE ?? 0), 1),
			rSnapshotAP: self.internalData.value.rSnapshotAP !== undefined ? Math.max(0, self.internalData.value.rSnapshotAP) : undefined,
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
		effectControls: {
			model: (self) =>
				computed({
					get() {
						return self.internalData.value.wSnapshotAP === undefined ? 0 : 1;
					},
					set(value) {
						if (value) {
							self.internalData.value.wSnapshotAP = self.stats.value.total.abilityPower;
							const effect = self.getEffect(EffectObjectName.luluWBuff)?.[0];
							if (effect) {
								effect.data.value[0] = 0;
							}
						} else {
							self.internalData.value.wSnapshotAP = undefined;
						}
					},
				}),
			refresh(self) {
				const effect = self.getEffect(EffectObjectName.luluWBuff)?.[0];
				if (effect) {
					effect.data.value[0] = 0;
				}
				self.internalData.value.wSnapshotAP = self.stats.value.total.abilityPower;
			},
			currentlySnapshot(_effectData, self) {
				return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(self.internalData.value.wSnapshotAP === undefined ? self.stats.value.total.abilityPower : self.internalData.value.wSnapshotAP, 3)}</scaleap>`;
			},
		} satisfies IEffectControlsProps<[], 'Lulu'>,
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
		effectControls: {
			model: (self) =>
				computed({
					get() {
						return self.internalData.value.rSnapshotAP === undefined ? 0 : 1;
					},
					set(value) {
						if (value) {
							self.internalData.value.rSnapshotAP = self.stats.value.total.abilityPower;
							const effect = self.getEffect(EffectObjectName.luluRWildGrowth)?.[0];
							if (effect) {
								effect.data.value[0] = 0;
							}
						} else {
							self.internalData.value.rSnapshotAP = undefined;
						}
					},
				}),
			refresh(self) {
				const effect = self.getEffect(EffectObjectName.luluRWildGrowth)?.[0];
				if (effect) {
					effect.data.value[0] = 0;
				}
				self.internalData.value.rSnapshotAP = self.stats.value.total.abilityPower;
			},
			currentlySnapshot(_effectData, self) {
				return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(self.internalData.value.rSnapshotAP === undefined ? self.stats.value.total.abilityPower : self.internalData.value.rSnapshotAP, 3)}</scaleap>`;
			},
		} satisfies IEffectControlsProps<[], 'Lulu'>,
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
			handler(self, { championPassiveStats }, { calculatedVariables }) {
				const { wSnapshotAP } = self.internalData.value;
				if (wSnapshotAP === undefined) {
					return;
				}

				const [bonusMS, bonusAS] = calculateWBuff(self.champion.value!, self.abilityLevels.value.w, wSnapshotAP);
				if (!Number.isNaN(bonusMS)) {
					calculatedVariables.totalBonusPercentMoveSpeed += bonusMS;
				}
				if (!Number.isNaN(bonusAS)) {
					championPassiveStats.bonusAttackSpeedPercent = (championPassiveStats.bonusAttackSpeedPercent ?? 0) + bonusAS;
				}
			},
		},
		preBonus: {
			handler(self, { championPassiveStats, itemPassivesStats, itemTotalStats }, { calculatedVariables, miscDebug }) {
				const { rSnapshotAP } = self.internalData.value;
				if (rSnapshotAP === undefined) {
					return;
				}

				const bonusHP = calculateRBonusHP(self.champion.value!, self.abilityLevels.value.r, rSnapshotAP);
				if (!Number.isNaN(bonusHP)) {
					championPassiveStats.hp = (championPassiveStats.hp ?? 0) + bonusHP;
					if (calculatedVariables.riftmakerBonusHPToAP) {
						const ap = bonusHP * calculatedVariables.riftmakerBonusHPToAP;
						itemPassivesStats.abilityPower += ap;
						itemTotalStats.abilityPower += ap;
						calculatedVariables.riftmakerVoidInfusion! += ap;
						calculatedVariables.apMultipliersBase += ap;
						miscDebug.riftmakerBonusHp! += bonusHP;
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
