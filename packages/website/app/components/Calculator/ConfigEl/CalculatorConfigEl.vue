<script setup vapor lang="ts">
import type { DamageSource, IDamageSource, IDamageSourceEffect } from '@lolcalc/core/DamageSource';
import type { IEffectAbilityId } from '@lolcalc/core/GameAbilityId';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { gameAbilityImage, gameAbilityImageSync, replaceGameIcons } from '@lolcalc/core/misc';
import type { IGameImageData } from '@lolcalc/core/misc';
import { AbilityType } from '@lolcalc/shared';
import { toValue } from 'vue';
import type { IConfigElDef } from '~/utils/component';
import type { IExtraComponentProps } from '~/utils/types';

const props = defineProps<
	IExtraComponentProps & {
		config: IConfigElDef;
		disabled?: boolean;
	}
>();

const config = props.config;
const slots = useSlots();

const isEffect = config.abilityId.type === AbilityType.effect;
const appliedEffect = isEffect ? computed<IDamageSourceEffect | undefined>(() => props.damageSource?.appliedEffects.value.find((effect) => effect.abilityId.id === config.abilityId.id)) : undefined;
const dataProperty: keyof IDamageSource = config.abilityId.type === AbilityType.champion ? 'internalData' : config.abilityId.type === AbilityType.dragon ? 'internalDragonData' : 'internalItemData';

const imgSrc = setupImgSrc();
const stringifiedAbilityId = GameAbilityId.stringify(config.abilityId);
const modelValue = computed(() => (isEffect ? (appliedEffect?.value?.data.value[config.property as number] ?? 0) : props.damageSource?.[dataProperty].value?.[config.property as string]));

function setupImgSrc(): MaybeRef<IGameImageData> {
	const variantImgIndex = config.kind === 'boolean' || config.kind === 'enum' ? config.variantImgIndex : undefined;
	if (variantImgIndex) {
		const imgRef = shallowRef<IGameImageData>(['', 0]);
		watch(
			() => variantImgIndex[0](props.damageSource),
			(value, _prev, onCleanup) => {
				let cancelled = false;
				onCleanup(() => {
					cancelled = true;
				});
				const idx = variantImgIndex[1](value);
				const syncImg = gameAbilityImageSync(config.abilityId, idx);
				if (syncImg) {
					imgRef.value = syncImg;
				} else {
					gameAbilityImage(config.abilityId, idx).then((imgGameData) => {
						if (!cancelled) {
							imgRef.value = imgGameData;
						}
					});
				}
			},
			{ immediate: true },
		);
		return imgRef;
	}

	const syncImg = gameAbilityImageSync(config.abilityId);
	if (syncImg) {
		return syncImg;
	}
	const imgRef = shallowRef<IGameImageData>(['', 0]);
	gameAbilityImage(config.abilityId).then((imgGameData) => {
		imgRef.value = imgGameData;
	});
	return imgRef;
}

function extraUpdateValue(value: any) {
	const damageSource = props.damageSource;
	if (!damageSource) return;
	if (isEffect) {
		if (appliedEffect?.value) {
			appliedEffect.value.data.value[config.property as number] = value;
		} else {
			/* effect components are displayed in effects dialog even when not present on damage source so they should handle adding themselves onto it when changed */
			damageSource.addEffect(config.abilityId as IEffectAbilityId, [value]);
		}
	} else {
		(damageSource[dataProperty] as Ref<Record<PropertyKey, any>>).value[config.property] = value;
	}
	config.onUpdate?.(value, damageSource);
}

const elIdSuffix = computed(() => `${props.idSuffix}-${stringifiedAbilityId}-${config.property as string}`);
const resolvedImgSrc = computed(() => toValue(imgSrc));

const effectControlsProps = config.kind !== 'enum' ? config.effectControlsProps : undefined;
const effectControlModel = effectControlsProps?.model ? computed(() => effectControlsProps.model!(props.damageSource)) : undefined;

function effectControlUpdateValue(val?: boolean | number) {
	if (effectControlModel?.value) {
		effectControlModel.value.value = val;
	}
}

function effectControlRefresh(isSourceChange = false) {
	effectControlsProps?.refresh(props.damageSource, isSourceChange);
}

const effectControlSnapshot = computed(() => replaceGameIcons(effectControlsProps?.currentlySnapshot(appliedEffect?.value?.data.value, props.damageSource) ?? '', undefined, true));
const effectControlValue = computed(() => effectControlModel?.value?.value);

const booleanModelValue = computed(() => (effectControlModel ? effectControlModel.value?.value : modelValue.value));
const booleanUpdateValue = effectControlModel ? effectControlUpdateValue : extraUpdateValue;

const selectEffectSourceProps = config.selectEffectSourceProps;
const selectEffectSourceInvalidMessage = selectEffectSourceProps ? computed(() => appliedEffect?.value?.source.value && selectEffectSourceProps.invalidMessage(appliedEffect.value.source.value)) : undefined;

function updateEffectSource(value?: DamageSource) {
	if (appliedEffect) {
		if (!appliedEffect.value) {
			if (config.kind === 'boolean') {
				booleanUpdateValue(0);
			} else {
				extraUpdateValue(0);
			}
		}
		appliedEffect.value!.source.value = value;
		if (config.kind !== 'enum') {
			effectControlRefresh(true);
		}
	} else {
		console.error(`[CalculatorConfigEl ${config.kind}] tried to update effect source but appliedEffect computed isn't present`, config.abilityId, config.property);
	}
}

let localMax: MaybeRef<number | undefined>;
let localStep: MaybeRef<number | undefined>;
let usedNumberInput: ReturnType<typeof useNumberInput> = () => {};

if (config.kind === 'number') {
	if (typeof config.max === 'function') {
		const resolvedMaxVal = config.max(props.damageSource);
		if (resolvedMaxVal instanceof Promise) {
			localMax = shallowRef<number | undefined>();
			resolvedMaxVal.then((v) => {
				(localMax as Ref<number>).value = v;
			});
		} else {
			localMax = resolvedMaxVal;
		}
	} else {
		localMax = config.max;
	}

	localStep = typeof config.step === 'function' ? config.step(props.damageSource) : config.step;

	const baseNumberInput = useNumberInput(
		config.abilityId.type === AbilityType.effect
			? /* effect components are displayed in effects dialog even when not present on damage source so they should handle adding themselves onto it when changed */
				() => [appliedEffect?.value?.data ?? props.damageSource.addEffect(config.abilityId as IEffectAbilityId).data, config.property as number]
			: () => [props.damageSource[config.abilityId.type === AbilityType.champion ? 'internalData' : config.abilityId.type === AbilityType.dragon ? 'internalDragonData' : 'internalItemData'], config.property as string],
		localStep === undefined || Number.isInteger(toValue(localStep)),
		localMax as MaybeRef<number> | undefined,
	);
	usedNumberInput = function handleNumberInput(event: Event) {
		baseNumberInput(event);
		config.onUpdate?.(modelValue.value, props.damageSource);
	};
}

const resolvedMax = computed(() => toValue(localMax));
const resolvedStep = computed(() => toValue(localStep));

function deriveValue(progress: number) {
	return config.kind === 'progress' ? config.getDerivedValue(progress, props.damageSource) : 0;
}

const resolvedOptions = computed(() => (config.kind === 'enum' ? toValue(config.options) : []));

const isInactive =
	config.kind === 'progress'
		? computed(() => config.inactive?.(props.damageSource) || (!isEffect && effectControlsProps && !effectControlModel?.value?.value ? true : undefined))
		: config.kind !== 'enum' && config.inactive
			? computed(() => config.inactive!(props.damageSource))
			: computed(() => undefined);

const resolvedTooltipTriggerAttrs = computed(() => (typeof props.tooltipTriggerAttrs === 'function' ? props.tooltipTriggerAttrs(config.abilityId, () => ({ damageSource: props.overrideDamageSource })) : props.tooltipTriggerAttrs));

const computedLabel = computeLabel(config);
const dataEffectOnTarget = computedLabel.includes('on target');

function computeLabel(def: IConfigElDef): string {
	if (def.kind === 'boolean') {
		let label =
			def.abilityId.type === AbilityType.champion
				? `[${def.abilityId.abilityKey === 'passive' ? 'P' : def.abilityId.abilityKey.toUpperCase()}]${def.labelPrefixApply ? ' apply' : ''} ${def.label}`
				: `${def.labelPrefixApply ? 'apply ' : ''}${def.label}`;
		if (def.labelAppendOnTarget) {
			label = `${label} on target`;
		}
		return label;
	}
	return def.abilityId.type === AbilityType.champion ? `[${def.abilityId.abilityKey === 'passive' ? 'P' : def.abilityId.abilityKey.toUpperCase()}] ${def.label}` : def.label;
}
</script>

<template>
	<CalculatorConfigElNumber
		v-if="config.kind === 'number'"
		:model-value="modelValue"
		:id-suffix="elIdSuffix"
		:img-src="resolvedImgSrc"
		:label="computedLabel"
		:min="config.min"
		:max="resolvedMax"
		:step="resolvedStep"
		:tooltip="config.tooltip"
		:disabled
		:inactive="isInactive"
		:used-number-input
		:tooltip-trigger-attrs="resolvedTooltipTriggerAttrs"
		:data-effect-on-target="dataEffectOnTarget"
		@update:model-value="extraUpdateValue"
	>
		<CalculatorEffectControls
			v-if="effectControlsProps"
			:id-suffix
			:model-value="effectControlValue"
			:no-apply="isEffect"
			:snapshot-text="effectControlSnapshot"
			@update:model-value="effectControlUpdateValue"
			@refresh="effectControlRefresh()"
		>
			<template v-if="slots.default" #default>
				<slot />
			</template>
		</CalculatorEffectControls>
		<slot v-else />
		<CalculatorEffectSourceSelect v-if="selectEffectSourceProps" :id-suffix :model-value="appliedEffect?.source.value" :invalid-message="selectEffectSourceInvalidMessage" @update:model-value="updateEffectSource" />
	</CalculatorConfigElNumber>
	<CalculatorConfigElProgress
		v-else-if="config.kind === 'progress'"
		:model-value="modelValue"
		:id-suffix="elIdSuffix"
		:img-src="resolvedImgSrc"
		:label="computedLabel"
		:max="config.max"
		:derive-value="deriveValue"
		:derived-symbol-suffix="config.derivedSymbolSuffix"
		:inactive="isInactive"
		:tooltip-trigger-attrs="resolvedTooltipTriggerAttrs"
		:data-effect-on-target="dataEffectOnTarget"
		@update:model-value="extraUpdateValue"
	>
		<CalculatorEffectControls
			v-if="effectControlsProps"
			:id-suffix
			:model-value="effectControlValue"
			:no-apply="isEffect"
			:snapshot-text="effectControlSnapshot"
			@update:model-value="effectControlUpdateValue"
			@refresh="effectControlRefresh()"
		>
			<template v-if="slots.default" #default>
				<slot />
			</template>
		</CalculatorEffectControls>
		<slot v-else />
		<CalculatorEffectSourceSelect v-if="selectEffectSourceProps" :id-suffix :model-value="appliedEffect?.source.value" :invalid-message="selectEffectSourceInvalidMessage" @update:model-value="updateEffectSource" />
	</CalculatorConfigElProgress>
	<CalculatorConfigElBoolean
		v-else-if="config.kind === 'boolean'"
		:model-value="booleanModelValue"
		:id-suffix="elIdSuffix"
		:img-src="resolvedImgSrc"
		:label="computedLabel"
		:tooltip="config.tooltip"
		:disabled
		:inactive="isInactive"
		:tooltip-trigger-attrs="resolvedTooltipTriggerAttrs"
		:data-effect-on-target="dataEffectOnTarget"
		@update:model-value="booleanUpdateValue"
	>
		<CalculatorEffectControls v-if="effectControlsProps" :id-suffix :model-value="effectControlValue" no-apply :snapshot-text="effectControlSnapshot" @update:model-value="booleanUpdateValue" @refresh="effectControlRefresh()">
			<template v-if="slots.default" #default>
				<slot />
			</template>
		</CalculatorEffectControls>
		<slot v-else />
		<CalculatorEffectSourceSelect v-if="selectEffectSourceProps" :id-suffix :model-value="appliedEffect?.source.value" :invalid-message="selectEffectSourceInvalidMessage" @update:model-value="updateEffectSource" />
	</CalculatorConfigElBoolean>
	<CalculatorConfigElEnum
		v-else
		:model-value="modelValue"
		:id-suffix="elIdSuffix"
		:img-src="resolvedImgSrc"
		:label="computedLabel"
		:options="resolvedOptions"
		:disabled
		:tooltip="config.tooltip"
		:tooltip-trigger-attrs="resolvedTooltipTriggerAttrs"
		:data-effect-on-target="dataEffectOnTarget"
		@update:model-value="extraUpdateValue"
	>
		<slot />
		<CalculatorEffectSourceSelect v-if="selectEffectSourceProps" :id-suffix :model-value="appliedEffect?.source.value" :invalid-message="selectEffectSourceInvalidMessage" @update:model-value="updateEffectSource" />
	</CalculatorConfigElEnum>
</template>
