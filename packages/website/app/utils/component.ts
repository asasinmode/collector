import type { DamageSource, IDamageSource, IDamageSourceEffect } from '@lolcalc/core/DamageSource';
import type { IEffectAbilityId, IGameAbilityId } from '@lolcalc/core/GameAbilityId';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { gameAbilityImage, gameAbilityImageSync, replaceGameIcons } from '@lolcalc/core/misc';
import type { IGameImageData } from '@lolcalc/core/misc';
import type { IEffectControlsProps, IExtraInactiveFn, IAbilityImgIndexGetter, IExtraOnValueUpdate, IGameAbilityData, ISelectEffectSourceProps } from '@lolcalc/core/specifics';
import { AbilityType } from '@lolcalc/shared';
import type { ComputedRef, SlotsType } from 'vue';
import { CalculatorEffectControls, CalculatorEffectSourceSelect, CalculatorConfigElBoolean, CalculatorConfigElEnum, CalculatorConfigElNumber, CalculatorConfigElProgress } from '#components';
import type { IExtraComponentProps } from './types';

export function numberConfigEl<T extends IGameAbilityId>(
	abilityId: T,
	property: DataKeys<IGameAbilityData<T>>,
	label: string,
	min?: number,
	max?: MaybeRef<number> | ((self: DamageSource) => Promise<number> | MaybeRef<number>),
	step?: MaybeRef<number> | ((self: DamageSource) => MaybeRef<number>),
	{
		onUpdate,
		effectControlsProps,
		selectEffectSourceProps,
		tooltip,
		inactive,
	}: {
		onUpdate?: IExtraOnValueUpdate;
		effectControlsProps?: IEffectControlsProps<any>;
		selectEffectSourceProps?: ISelectEffectSourceProps;
		tooltip?: string;
		inactive?: IExtraInactiveFn;
	} = {},
) {
	return defineComponent<IExtraComponentProps>(
		(props, ctx) => {
			const [imgSrc, stringifiedAbilityId, modelValue, updateValue, appliedEffect, isEffect] = extraComponentData(abilityId, property, () => props.damageSource, { onUpdate });

			let localMax: MaybeRef<number | undefined>;
			if (typeof max === 'function') {
				const resolvedMax = max(props.damageSource);
				if (resolvedMax instanceof Promise) {
					localMax = shallowRef<number | undefined>();
					resolvedMax.then((v) => {
						(localMax as Ref<number>).value = v;
					});
				} else {
					localMax = resolvedMax;
				}
			} else {
				localMax = max;
			}

			let localStep = step;
			if (typeof localStep === 'function') {
				localStep = localStep(props.damageSource);
			}

			const _usedNumberInput = useNumberInput(
				abilityId.type === AbilityType.effect
					? /* effect components are displayed in effects dialog even when not present on damage source so they should handle adding themselves onto it when changed */
						() => [appliedEffect?.value?.data ?? props.damageSource.addEffect(abilityId).data, property as number]
					: () => [props.damageSource[abilityId.type === AbilityType.champion ? 'internalData' : abilityId.type === AbilityType.dragon ? 'internalDragonData' : 'internalItemData'], property as string],
				localStep === undefined || Number.isInteger(toValue(localStep)),
				localMax as MaybeRef<number> | undefined,
			);
			const usedNumberInput = function (event: Event) {
				_usedNumberInput(event);
				onUpdate?.(modelValue.value, props.damageSource);
			};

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

			const selectEffectSourceInvalidMessage = selectEffectSourceProps?.invalidMessage && computed(() => appliedEffect?.value?.source.value && selectEffectSourceProps.invalidMessage(appliedEffect?.value?.source.value));
			function updateEffectSource(value?: DamageSource) {
				if (appliedEffect) {
					!appliedEffect.value && updateValue(0);
					appliedEffect.value!.source.value = value;
					effectControlRefresh(true);
				} else {
					console.error("[utils/component number] tried to update effect source but appliedEffect computed isn't present", abilityId, property);
				}
			}

			const isInactive = inactive ? computed(() => inactive(props.damageSource)) : false;

			const tooltipTriggerAttrs = typeof props.tooltipTriggerAttrs === 'function' ? props.tooltipTriggerAttrs(abilityId) : props.tooltipTriggerAttrs;

			const computedLabel = computeLabel(label, abilityId);
			const dataEffectOnTarget = computedLabel.includes('on target');

			return () =>
				h(
					CalculatorConfigElNumber,
					{
						modelValue: modelValue.value,
						idSuffix: `${props.idSuffix}-${stringifiedAbilityId}-${property as string}`,
						imgSrc: toValue(imgSrc),
						label: computedLabel,
						min,
						max: toValue(localMax),
						step: toValue(localStep),
						tooltip,
						inactive: isInactive && isInactive.value,
						usedNumberInput,
						tooltipTriggerAttrs,
						'onUpdate:modelValue': updateValue,
						'data-effect-on-target': dataEffectOnTarget,
					},
					effectControlsProps
						? {
								default: () => [
									createEffectControls(props.idSuffix, effectControlModel?.value?.value, effectControlUpdateValue, effectControlRefresh, ctx.slots, isEffect, effectControlSnapshot.value),
									selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
								],
							}
						: {
								default: () => {
									const defaultSlots = ctx.slots.default?.();
									return [
										...(Array.isArray(defaultSlots) ? defaultSlots : [defaultSlots]),
										selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
									];
								},
							},
				);
		},
		{ props: ['damageSource', 'idSuffix', 'abilityId', 'tooltipTriggerAttrs', 'overrideDamageSource'] },
	);
}

export function progressConfigEl<T extends IGameAbilityId>(
	abilityId: T,
	property: DataKeys<IGameAbilityData<T>>,
	label: string,
	getDerivedValue: (progress: number, self: DamageSource) => number,
	{
		effectControlsProps,
		selectEffectSourceProps,
		derivedSymbolSuffix = '%',
		onUpdate,
		max,
		inactive,
	}: {
		effectControlsProps?: IEffectControlsProps<any>;
		selectEffectSourceProps?: ISelectEffectSourceProps;
		derivedSymbolSuffix?: string;
		max?: number;
		onUpdate?: IExtraOnValueUpdate;
		inactive?: IExtraInactiveFn;
	} = {},
) {
	return defineComponent<IExtraComponentProps>(
		(props, ctx) => {
			const [imgSrc, stringifiedAbilityId, modelValue, updateValue, appliedEffect, isEffect] = extraComponentData(abilityId, property, () => props.damageSource, { onUpdate });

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

			const selectEffectSourceInvalidMessage = selectEffectSourceProps?.invalidMessage && computed(() => appliedEffect?.value?.source.value && selectEffectSourceProps.invalidMessage(appliedEffect?.value?.source.value));
			function updateEffectSource(value?: DamageSource) {
				if (appliedEffect) {
					!appliedEffect.value && updateValue(0);
					appliedEffect.value!.source.value = value;
					effectControlRefresh(true);
				} else {
					console.error("[utils/component progress] tried to update effect source but appliedEffect computed isn't present", abilityId, property);
				}
			}

			function deriveValue(progress: number) {
				return getDerivedValue(progress, props.damageSource);
			}

			const tooltipTriggerAttrs = typeof props.tooltipTriggerAttrs === 'function' ? props.tooltipTriggerAttrs(abilityId, () => ({ damageSource: props.overrideDamageSource })) : props.tooltipTriggerAttrs;

			const isInactive = computed(() => inactive?.(props.damageSource) || (!isEffect && effectControlsProps && !effectControlModel?.value?.value ? true : undefined));

			const computedLabel = computeLabel(label, abilityId);
			const dataEffectOnTarget = computedLabel.includes('on target');

			return () =>
				h(
					CalculatorConfigElProgress,
					{
						modelValue: modelValue.value,
						idSuffix: `${props.idSuffix}-${stringifiedAbilityId}-${property as string}`,
						imgSrc: toValue(imgSrc),
						label: computedLabel,
						max,
						deriveValue,
						derivedSymbolSuffix,
						tooltipTriggerAttrs,
						'onUpdate:modelValue': updateValue,
						inactive: isInactive.value,
						'data-effect-on-target': dataEffectOnTarget,
					},
					effectControlsProps
						? {
								default: () => [
									createEffectControls(props.idSuffix, effectControlModel?.value?.value, effectControlUpdateValue, effectControlRefresh, ctx.slots, isEffect, effectControlSnapshot.value),
									selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
								],
							}
						: {
								default: () => {
									const defaultSlots = ctx.slots.default?.();
									return [
										...(Array.isArray(defaultSlots) ? defaultSlots : [defaultSlots]),
										selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
									];
								},
							},
				);
		},
		{ props: ['damageSource', 'idSuffix', 'abilityId', 'tooltipTriggerAttrs', 'overrideDamageSource'] },
	);
}

export function booleanConfigEl<T extends IGameAbilityId>(
	abilityId: T,
	property: DataKeys<IGameAbilityData<T>>,
	label: string,
	labelPrefixApply = true,
	labelAppendOnTarget = false,
	tooltip?: string,
	{
		onUpdate,
		effectControlsProps,
		selectEffectSourceProps,
		inactive,
		variantImgIndex,
	}: {
		onUpdate?: IExtraOnValueUpdate;
		effectControlsProps?: IEffectControlsProps<any>;
		selectEffectSourceProps?: ISelectEffectSourceProps;
		inactive?: IExtraInactiveFn;
		variantImgIndex?: IAbilityImgIndexGetter<any, any>;
	} = {},
) {
	return defineComponent<IExtraComponentProps>(
		(props, ctx) => {
			const [imgSrc, stringifiedAbilityId, modelValue, extraUpdateValue, appliedEffect] = extraComponentData(abilityId, property, () => props.damageSource, { onUpdate, variantImgIndex });

			const isInactive = inactive ? computed(() => inactive(props.damageSource)) : false;

			/* kind of unusual but works for the things that use it atm (bloodmail, akali) */
			const effectControlModel = effectControlsProps?.model ? computed(() => effectControlsProps.model!(props.damageSource)) : undefined;
			const updateValue = effectControlModel
				? (value?: boolean | number) => {
						if (effectControlModel.value) {
							effectControlModel.value.value = value;
						}
					}
				: extraUpdateValue;
			function effectControlRefresh(isSourceChange = false) {
				effectControlsProps?.refresh(props.damageSource, isSourceChange);
			}
			const effectControlSnapshot = computed(() => replaceGameIcons(effectControlsProps?.currentlySnapshot(appliedEffect?.value?.data.value, props.damageSource) ?? '', undefined, true));

			const selectEffectSourceInvalidMessage = selectEffectSourceProps?.invalidMessage && computed(() => appliedEffect?.value?.source.value && selectEffectSourceProps.invalidMessage(appliedEffect?.value?.source.value));
			function updateEffectSource(value?: DamageSource) {
				if (appliedEffect) {
					!appliedEffect.value && updateValue(0);
					appliedEffect.value!.source.value = value;
					effectControlRefresh(true);
				} else {
					console.error("[utils/component progress] tried to update effect source but appliedEffect computed isn't present", abilityId, property);
				}
			}

			const computedValue = computed(() => (effectControlModel ? effectControlModel.value?.value : modelValue.value));

			const tooltipTriggerAttrs = typeof props.tooltipTriggerAttrs === 'function' ? props.tooltipTriggerAttrs(abilityId, () => ({ damageSource: props.overrideDamageSource })) : props.tooltipTriggerAttrs;

			let computedLabel =
				abilityId.type === AbilityType.champion ? `[${abilityId.abilityKey === 'passive' ? 'P' : abilityId.abilityKey.toUpperCase()}]${labelPrefixApply ? ' apply' : ''} ${label}` : `${labelPrefixApply ? 'apply ' : ''}${label}`;
			if (labelAppendOnTarget) {
				computedLabel = `${computedLabel} on target`;
			}
			const dataEffectOnTarget = computedLabel.includes('on target');

			return () =>
				h(
					CalculatorConfigElBoolean,
					{
						modelValue: computedValue.value,
						idSuffix: `${props.idSuffix}-${stringifiedAbilityId}-${property as string}`,
						imgSrc: toValue(imgSrc),
						tooltip,
						inactive: isInactive && isInactive.value,
						label: computedLabel,
						tooltipTriggerAttrs,
						'onUpdate:modelValue': updateValue,
						'data-effect-on-target': dataEffectOnTarget,
					},
					effectControlsProps
						? {
								default: () => [
									createEffectControls(props.idSuffix, effectControlModel?.value?.value, updateValue, effectControlRefresh, ctx.slots, true, effectControlSnapshot.value),
									selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
								],
							}
						: {
								default: () => {
									const defaultSlots = ctx.slots.default?.();
									return [
										...(Array.isArray(defaultSlots) ? defaultSlots : [defaultSlots]),
										selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
									];
								},
							},
				);
		},
		{ props: ['damageSource', 'idSuffix', 'abilityId', 'tooltipTriggerAttrs', 'overrideDamageSource'] },
	);
}

export function enumConfigEl<T extends IGameAbilityId>(
	abilityId: T,
	property: DataKeys<IGameAbilityData<T>>,
	label: string,
	options: MaybeRef<[value: number, label: string | number][]>,
	{
		selectEffectSourceProps,
		variantImgIndex,
		onUpdate,
		tooltip,
	}: {
		selectEffectSourceProps?: ISelectEffectSourceProps;
		/** will be computed and watched, then passed to `gameAbilityImage` */
		variantImgIndex?: IAbilityImgIndexGetter<any, any>;
		onUpdate?: IExtraOnValueUpdate;
		tooltip?: string;
	} = {},
) {
	return defineComponent<IExtraComponentProps>(
		(props, ctx) => {
			const [imgSrc, stringifiedAbilityId, modelValue, updateValue, appliedEffect] = extraComponentData(abilityId, property, () => props.damageSource, { variantImgIndex, onUpdate });

			const selectEffectSourceInvalidMessage = selectEffectSourceProps?.invalidMessage && computed(() => appliedEffect?.value?.source.value && selectEffectSourceProps.invalidMessage(appliedEffect?.value?.source.value));
			function updateEffectSource(value?: DamageSource) {
				if (appliedEffect) {
					!appliedEffect.value && updateValue(0);
					appliedEffect.value!.source.value = value;
				} else {
					console.error("[utils/component number] tried to update effect source but appliedEffect computed isn't present", abilityId, property);
				}
			}

			const tooltipTriggerAttrs = typeof props.tooltipTriggerAttrs === 'function' ? props.tooltipTriggerAttrs(abilityId, () => ({ damageSource: props.overrideDamageSource })) : props.tooltipTriggerAttrs;

			const computedLabel = computeLabel(label, abilityId);
			const dataEffectOnTarget = computedLabel.includes('on target');

			return () =>
				h(
					CalculatorConfigElEnum,
					{
						modelValue: modelValue.value,
						idSuffix: `${props.idSuffix}-${stringifiedAbilityId}-${property as string}`,
						imgSrc: toValue(imgSrc),
						label: computedLabel,
						options: toValue(options),
						tooltipTriggerAttrs,
						tooltip,
						'onUpdate:modelValue': updateValue,
						'data-effect-on-target': dataEffectOnTarget,
					},
					{
						default: () => {
							const defaultSlots = ctx.slots.default?.();
							return [
								...(Array.isArray(defaultSlots) ? defaultSlots : [defaultSlots]),
								selectEffectSourceInvalidMessage && createSelectEffectSource(props.idSuffix, appliedEffect?.value?.source.value, updateEffectSource, selectEffectSourceInvalidMessage),
							];
						},
					},
				);
		},
		{ props: ['damageSource', 'idSuffix', 'abilityId', 'tooltipTriggerAttrs', 'overrideDamageSource'] },
	);
}

function extraComponentData(
	abilityId: IGameAbilityId,
	property: PropertyKey,
	getDamageSource: () => DamageSource,
	{
		onUpdate,
		variantImgIndex,
	}: {
		onUpdate?: IExtraOnValueUpdate;
		variantImgIndex?: IAbilityImgIndexGetter<any>;
	} = {},
): [imgSrc: MaybeRef<IGameImageData>, stringifiedAbilityId: string, value: ComputedRef<any>, updateValue: (value: any) => void, appliedEffect: ComputedRef<IDamageSourceEffect | undefined> | undefined, isEffect: boolean] {
	const isEffect = abilityId.type === AbilityType.effect;
	const appliedEffect = isEffect ? computed<IDamageSourceEffect | undefined>(() => getDamageSource()?.appliedEffects.value.find((effect) => effect.abilityId.id === abilityId.id)) : undefined;

	const dataProperty: keyof IDamageSource = abilityId.type === AbilityType.champion ? 'internalData' : abilityId.type === AbilityType.dragon ? 'internalDragonData' : 'internalItemData';

	let imgSrc: MaybeRef<IGameImageData>;
	if (variantImgIndex) {
		const imgRef = shallowRef<IGameImageData>(['', 0]);
		imgSrc = imgRef;
		watch(
			() => variantImgIndex[0](getDamageSource()),
			(value, _prev, onCleanup) => {
				let cancelled = false;
				onCleanup(() => {
					cancelled = true;
				});
				const idx = variantImgIndex[1](value);
				const syncImg = gameAbilityImageSync(abilityId, idx);
				if (syncImg) {
					imgRef.value = syncImg;
				} else {
					gameAbilityImage(abilityId, idx).then((imgGameData) => {
						if (!cancelled) {
							imgRef.value = imgGameData;
						}
					});
				}
			},
			{ immediate: true },
		);
	} else {
		const syncImg = gameAbilityImageSync(abilityId);
		if (syncImg) {
			imgSrc = syncImg;
		} else {
			const imgRef = shallowRef<IGameImageData>(['', 0]);
			imgSrc = imgRef;
			gameAbilityImage(abilityId).then((imgGameData) => {
				imgRef.value = imgGameData;
			});
		}
	}

	return [
		imgSrc,
		GameAbilityId.stringify(abilityId),
		computed(() => (isEffect ? (appliedEffect?.value?.data.value[property as number] ?? 0) : getDamageSource()?.[dataProperty].value?.[property as string])),
		function updateValue(value: any) {
			const damageSource = getDamageSource();
			if (!damageSource) return;
			if (isEffect) {
				if (appliedEffect?.value) {
					appliedEffect.value.data.value[property as number] = value;
				} else {
					/* effect components are displayed in effects dialog even when not present on damage source so they should handle adding themselves onto it when changed */
					damageSource.addEffect(abilityId as IEffectAbilityId, [value]);
				}
			} else {
				damageSource[dataProperty].value[property] = value;
			}
			onUpdate?.(value, damageSource);
		},
		appliedEffect,
		isEffect,
	];
}

function createEffectControls(idSuffix: string, modelValue: number | boolean | undefined, updateValue: (value: number | boolean | undefined) => void, refresh: () => void, slots: SlotsType, noApply?: boolean, snapshotText?: string) {
	return h(
		CalculatorEffectControls,
		{
			idSuffix,
			modelValue,
			noApply,
			snapshotText,
			'onUpdate:modelValue': updateValue,
			onRefresh: refresh,
		},
		slots,
	);
}

function createSelectEffectSource(idSuffix: string, modelValue: DamageSource | undefined, updateValue: (value: DamageSource | undefined) => void, invalidMessage: ComputedRef<ReturnType<ISelectEffectSourceProps['invalidMessage']>>) {
	return h(CalculatorEffectSourceSelect, {
		idSuffix,
		modelValue,
		'onUpdate:modelValue': updateValue,
		invalidMessage: invalidMessage.value,
	});
}

type TupleKeys<T extends readonly unknown[]> = Exclude<keyof T, keyof any[]>;
type TupleIndexes<T extends readonly unknown[]> = TupleKeys<T> extends `${infer N extends number}` ? N : never;
type DataKeys<T> = T extends any[] ? TupleIndexes<T> : keyof T;

export function LoadingConfigEl() {
	return h('article', { class: 'loading', 'aria-busy': 'true' }, 'loading...');
}

function computeLabel(label: string, abilityId: IGameAbilityId) {
	return abilityId.type === AbilityType.champion ? `[${abilityId.abilityKey === 'passive' ? 'P' : abilityId.abilityKey.toUpperCase()}] ${label}` : label;
}
