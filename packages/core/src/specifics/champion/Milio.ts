import type IMilio from '@lolcalc/data/files/champion/Milio.json';
import { VariableType } from '@lolcalc/shared';
import { computed, toValue } from 'vue';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			passiveAllySourceId: self.internalData.value.passiveAllySourceId ?? '0',
			_passiveAllyAD: computed(() => {
				const id = self.internalData.value.passiveAllySourceId?.toString();
				if (!id || id === '0') return 0;
				const src = self.sourcesTargetsRef?.[0][1].value.find((s) => s.id === id) ?? self.sourcesTargetsRef?.[1][1].value.find((s) => s.id === id);
				if (!src) {
					console.warn('[CHAMPION_SPECIFICS milio] failed to find specified damage source', id);
					return 0;
				}
				return src.stats.value.total.attackDamage;
			}),
		};
	},
	passive: {
		variables: defineChampionVariables<'Milio', typeof IMilio, 'passive'>()({
			known: {
				TotalDamage: [],
			},
			calculate(self) {
				const adRatio = readAbilityVar(self, 'passive', 'ADBurstRatio');
				const burn = readAbilityVar(self, 'passive', 'BurnDamage');
				return {
					TotalDamage: {
						value: adRatio !== undefined && burn !== undefined ? burn + adRatio * toValue(self.internalData.value._passiveAllyAD) : Number.NaN,
					},
				};
			},
			meta: {
				BurnDamage: {
					type: VariableType.magic,
				},
				TotalDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
			},
			uninteresting: ['BurnDuration'],
		}),
	},
} satisfies IChampionSpecific<'Milio'>;
