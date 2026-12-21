import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { EFFECT_SPECIFICS_OBJECT_ENTRIES } from '@lolcalc/core/specifics/effect';
import type { EffectObjectName } from '@lolcalc/shared';
import { AbilityType } from '@lolcalc/shared';
import type { IConfigElDef } from '~/utils/component';

export const EFFECT_CONFIG_ELS: Partial<Record<EffectObjectName, IConfigElDef>> = {};

for (const [effectObjectName, effectSpecific] of EFFECT_SPECIFICS_OBJECT_ENTRIES) {
	const abilityId = GameAbilityId.build(AbilityType.effect, effectObjectName);
	const { label, minValue, maxValue, enumOptions, deriveProgressValue } = effectSpecific;

	EFFECT_CONFIG_ELS[effectObjectName] = enumOptions
		? enumConfigEl(
				abilityId,
				0,
				label,
				Object.entries(enumOptions).map(([key, value]) => [value, key]),
				{
					selectEffectSourceProps: effectSpecific.sourceControls,
					onUpdate: effectSpecific.onValueUpdate,
				},
			)
		: deriveProgressValue
			? progressConfigEl(abilityId, 0, label, deriveProgressValue, {
					selectEffectSourceProps: effectSpecific.sourceControls,
					effectControlsProps: effectSpecific.effectControls,
					derivedSymbolSuffix: effectSpecific.progressComponentSymbol,
					onUpdate: effectSpecific.onValueUpdate,
				})
			: minValue !== undefined || (maxValue !== undefined && maxValue !== 1)
				? numberConfigEl(abilityId, 0, label, minValue ?? 0, maxValue, undefined, {
						onUpdate: effectSpecific.onValueUpdate,
						effectControlsProps: effectSpecific.effectControls,
						selectEffectSourceProps: effectSpecific.sourceControls,
					})
				: booleanConfigEl(abilityId, 0, label, false, undefined, effectSpecific.componentTooltip, {
						onUpdate: effectSpecific.onValueUpdate,
						effectControlsProps: effectSpecific.effectControls,
						selectEffectSourceProps: effectSpecific.sourceControls,
					});
}
