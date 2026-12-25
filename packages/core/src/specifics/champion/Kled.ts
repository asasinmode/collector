import type IKled from '@lolcalc/data/files/champion/Kled.json';
import { clamp } from '@lolcalc/shared/utils.ts';
import { watch } from 'vue';
import type { IChampionSpecific } from '../champion.ts';
import type { IExtraInactiveFn } from '../index.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalResists, clampInt, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		const initSkaarlMaxHP = self.stats.value.bonus.hp + (self.stats.value.variables.kledSkaarlHP ?? 0);
		return {
			kledCurrentHP: clamp(0, Math.round(self.internalData.value.kledCurrentHP ?? self.stats.value.baseOnLevel.hp), self.stats.value.baseOnLevel.hp),
			skaarlCurrentHP: clamp(0, Math.round(self.internalData.value.skaarlCurrentHP ?? initSkaarlMaxHP), initSkaarlMaxHP),
			runningTowardsEnemy: clampInt(self.internalData.value.runningTowardsEnemy, 1),
			enemiesNearby: nonNegInt(self.internalData.value.enemiesNearby),
			_watchHandles: [
				watch(
					() => self.internalData.value.kledCurrentHP + self.internalData.value.skaarlCurrentHP,
					(value) => {
						self.currentHealth.value = Math.min(value, self.stats.value.total.hp);
					},
				),
				watch(
					() => `${Math.ceil(self.stats.value.baseOnLevel.hp)}:${Math.floor((self.stats.value.variables.kledSkaarlHP ?? 0) + self.stats.value.bonus.hp)}:${self.maxHealth.value}`,
					(_value, previousValue) => {
						const [rawPreviousMaxKledHP, rawPreviousMaxSkaarlHP] = previousValue?.split(':');
						const previousMaxKledHP = rawPreviousMaxKledHP ? Number.parseFloat(rawPreviousMaxKledHP) : undefined;
						const previousMaxSkaarlHP = rawPreviousMaxSkaarlHP ? Number.parseFloat(rawPreviousMaxSkaarlHP) : undefined;

						if (previousMaxKledHP !== undefined && self.internalData.value.kledCurrentHP === Math.ceil(previousMaxKledHP)) {
							self.internalData.value.kledCurrentHP = self.stats.value.baseOnLevel.hp;
						} else {
							self.internalData.value.kledCurrentHP = Math.min(self.stats.value.baseOnLevel.hp, self.internalData.value.kledCurrentHP ?? 0);
						}
						self.internalData.value.kledCurrentHP = Math.ceil(self.internalData.value.kledCurrentHP);

						if (self.internalData.value.skaarlCurrentHP === previousMaxSkaarlHP) {
							self.internalData.value.skaarlCurrentHP = self.stats.value.bonus.hp + (self.stats.value.variables.kledSkaarlHP ?? 0);
						} else {
							self.internalData.value.skaarlCurrentHP = Math.min(self.stats.value.bonus.hp + (self.stats.value.variables.kledSkaarlHP ?? 0), self.internalData.value.skaarlCurrentHP ?? 0);
						}
						self.internalData.value.skaarlCurrentHP = Math.floor(self.internalData.value.skaarlCurrentHP);
					},
				),
				watch(
					() => self.stats.value.variables.kledIsDismounted,
					(value) => {
						self.abilityVariantsIndexes.value.q = value ? 1 : 0;
					},
					{ immediate: true },
				),
			],
		};
	},
	dismountedComponentsInactive: ((self) => !self.stats.value.variables.kledIsDismounted) satisfies IExtraInactiveFn,
	passive: {
		variables: defineChampionVariables<'Kled', typeof IKled, 'passive'>()({
			uninteresting: ['ResistBonusPerEnemy', 'CourageVsChamps', 'CourageVsOther', 'CourageLastHit', 'MountCooldown'],
		}),
	},
	q: {
		additionalVariantsObjectNames: ['KledRiderQ'],
	},
	e: {
		isDisabled: (self) => self.stats.value.variables.kledIsDismounted,
	},
	r: {
		isDisabled: (self) => self.stats.value.variables.kledIsDismounted,
	},
	calculateHooks: {
		postInit: {
			handler(self, { baseStats, championPassiveStats }, { variables }) {
				variables.kledIsDismounted = self.internalData.value.skaarlCurrentHP === 0;

				if (!variables.kledIsDismounted) {
					return;
				}
				const msPenalty = readAbilityVar(self, 'passive', 'DismountedMSPenalty');
				if (msPenalty !== undefined) {
					baseStats.moveSpeed -= msPenalty;
				}

				if (self.internalData.value.runningTowardsEnemy) {
					const msTowardsEnemy = readAbilityVar(self, 'passive', 'DismountedMS');
					if (msTowardsEnemy !== undefined) {
						championPassiveStats.moveSpeed = msTowardsEnemy;
					}
				}
			},
		},
		postTotal: {
			handler(self, { totalStats, bonusStats, championPassiveStats, itemPassivesStats, itemTotalStats, totalPreMultipliersStats, dragonStatMultipliers, dragonStats, totalMultipliersStats }, { variables, pipeline }) {
				const passiveOpts = {
					level: self.level.value,
					stats: { bonus: { hp: bonusStats.hp } },
				};
				const skaarlBaseHP = readAbilityVar(self, 'passive', 'SkaarlHealth', passiveOpts);
				if (skaarlBaseHP === undefined) {
					return;
				}

				variables.kledSkaarlHP = skaarlBaseHP;
				totalStats.hp += skaarlBaseHP;
				totalPreMultipliersStats.hp += skaarlBaseHP;

				if (!variables.kledIsDismounted) {
					return;
				}

				let resists = readAbilityVar(self, 'passive', 'DismountedResistBonus', passiveOpts) ?? 0;

				if (self.internalData.value.enemiesNearby) {
					const bonusResistPerEnemy = readAbilityVar(self, 'passive', 'ResistBonusPerEnemy', passiveOpts);
					const maxBonusResist = readAbilityVar(self, 'passive', 'DismountedResistBonusMax', passiveOpts);
					if (maxBonusResist !== undefined && bonusResistPerEnemy !== undefined) {
						resists = Math.min(maxBonusResist, resists * (1 + self.internalData.value.enemiesNearby * bonusResistPerEnemy));
					}
				}

				applyPostTotalResists(
					resists,
					resists,
					{ championPassiveStats, totalPreMultipliersStats, totalMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers, bonusStats, totalStats },
					{ variables, pipeline },
				);
			},
			priority: HOOK_PRIORITIES.postTotal.Kled,
		},
	},
} satisfies IChampionSpecific<'Kled'>;
