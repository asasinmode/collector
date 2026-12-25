import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type IOrnn from '@lolcalc/data/files/champion/Ornn.json';
import { watch } from 'vue';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMasterworkLevel = dataValueMaxStacks<'Ornn', typeof IOrnn>('passive', 'MasterworkLevel');

const passiveMaxUpgradedAllies = 4;

function passiveCalculateMaxUpgradedAllies(self: DamageSource<'Ornn'>): number {
	return Math.min(passiveMaxUpgradedAllies, Math.max(0, self.level.value - passiveMasterworkLevel(self)));
}

export default {
	setupData(self) {
		const _masterworkLevel = passiveMasterworkLevel(self);
		return {
			masterworkItemSlot: self.level.value >= _masterworkLevel ? clampInt(self.internalData.value.masterworkItemSlot, 6, 1, -1) : 1,
			passiveUpgradedAllies: clampInt(self.internalData.value.passiveUpgradedAllies, passiveCalculateMaxUpgradedAllies(self)),
			_masterworkLevel,
			_watchHandles: [
				watch(self.level, () => {
					self.internalData.value.passiveUpgradedAllies = Math.min(self.internalData.value.passiveUpgradedAllies, passiveCalculateMaxUpgradedAllies(self));
				}),
			],
		};
	},
	passive: {
		calculateMaxUpgradedAllies: passiveCalculateMaxUpgradedAllies,
		variables: defineChampionVariables<'Ornn', typeof IOrnn, 'passive'>()({
			staticKnown: {
				GameModeInteger: [1],
			},
			known: {
				f1: [],
				f2: [],
				f3: [],
				f4: [],
			},
			calculate(self) {
				return {
					f1: {
						value: self.stats.value.variables.ornnPassiveStatAmp ?? 0,
					},
					f2: {
						value: self.stats.value.championPassive.armor ?? 0,
					},
					f3: {
						value: self.stats.value.championPassive.magicResist ?? 0,
					},
					f4: {
						value: self.stats.value.championPassive.hp ?? 0,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'AmpPercent',
					isPercentage: true,
					multiplier: 100,
				},
				f2: {
					displayedName: 'BonusArmor',
				},
				f3: {
					displayedName: 'BonusMagicResist',
				},
				f4: {
					displayedName: 'BonusHP',
				},
			},
			uninteresting: ['MasterworkLevel', 'BaseStatAmp', 'AdditionalMythicStatAmp'],
		}),
	},
	q: {
		dataOverrides: {
			isImmobilizing: false,
		},
	},
	r: {
		dataOverrides: {
			isImmobilizing: true,
		},
	},
	calculateHooks: {
		postItemTotal: {
			handler(self, { championPassiveStats, itemPassivesStats, itemTotalStats, totalMultipliersStats }, { variables, pipeline }) {
				const baseStatAmp = readAbilityVar(self, 'passive', 'BaseStatAmp');
				const additionalStatAmp = readAbilityVar(self, 'passive', 'AdditionalMythicStatAmp');

				if (baseStatAmp !== undefined && additionalStatAmp !== undefined) {
					variables.ornnPassiveStatAmp = baseStatAmp + additionalStatAmp * (self.internalData.value.passiveUpgradedAllies + (~self.internalData.value.masterworkItemSlot && self.level.value >= passiveMasterworkLevel(self) ? 1 : 0));
				}

				if (!variables.ornnPassiveStatAmp) {
					return;
				}

				championPassiveStats.hp = itemTotalStats.hp * variables.ornnPassiveStatAmp;
				totalMultipliersStats.hp += championPassiveStats.hp;

				if (championPassiveStats.hp && pipeline.riftmakerBonusHPToAP) {
					const ap = championPassiveStats.hp * pipeline.riftmakerBonusHPToAP;
					variables.riftmakerVoidInfusion! += ap;
					pipeline.apMultipliersBase += ap;
					pipeline.additionalAdaptiveForceCheckAp -= ap;
					itemPassivesStats.abilityPower += ap;
					itemTotalStats.abilityPower += ap;
				}
			},
			priority: HOOK_PRIORITIES.postItemTotal.Ornn,
		},
		onTotalPreMultipliers: {
			handler(_self, { championPassiveStats, bonusStats, runeShardStats, itemPassivesStats, itemTotalStats, totalMultipliersStats, totalPreMultipliersStats }, { variables, pipeline }) {
				if (!variables.ornnPassiveStatAmp) {
					return;
				}

				/* this hp was already added to bonus from `championPassiveStats.hp` set in `preItemTotal` hook. Remove it so it's not doubled */
				bonusStats.hp -= championPassiveStats.hp!;
				totalPreMultipliersStats.hp -= championPassiveStats.hp!;

				const hp = (runeShardStats.hp ?? 0) * variables.ornnPassiveStatAmp;
				championPassiveStats.hp! += hp;
				totalMultipliersStats.hp += hp;

				if (hp && pipeline.riftmakerBonusHPToAP) {
					const ap = hp * pipeline.riftmakerBonusHPToAP;
					variables.riftmakerVoidInfusion! += ap;
					pipeline.apMultipliersBase += ap;
					itemPassivesStats.abilityPower += ap;
					itemTotalStats.abilityPower += ap;
					bonusStats.abilityPower += ap;
					totalPreMultipliersStats.abilityPower += ap;

					if (pipeline.rabadonApMultiplier) {
						const value = ap * pipeline.rabadonApMultiplier;
						variables.rabadonMagicalOpus! += value;
						itemPassivesStats.abilityPower += value;
						itemTotalStats.abilityPower += value;
						bonusStats.abilityPower += value;
						totalPreMultipliersStats.abilityPower += value;
					}

					if (pipeline.blackfireTorchBBlazeMultiplier) {
						const value = ap * pipeline.blackfireTorchBBlazeMultiplier;
						itemPassivesStats.abilityPower += value;
						itemTotalStats.abilityPower += value;
						bonusStats.abilityPower += value;
						totalPreMultipliersStats.abilityPower += value;
					}
				}

				championPassiveStats.armor = bonusStats.armor * variables.ornnPassiveStatAmp;
				totalMultipliersStats.armor += championPassiveStats.armor;

				championPassiveStats.magicResist = bonusStats.magicResist * variables.ornnPassiveStatAmp;
				totalMultipliersStats.magicResist += championPassiveStats.magicResist;
			},
			priority: HOOK_PRIORITIES.onTotalPreMultipliers.Ornn,
		},
	},
} satisfies IChampionSpecific<'Ornn'>;
