import type { DamageSource } from '@lolcalc/core/DamageSource';
import type { IGameAbilityId } from '@lolcalc/core/GameAbilityId';
import type { IAbilityImgIndexGetter, IEffectControlsProps, IExtraInactiveFn, IExtraOnValueUpdate, IGameAbilityData, ISelectEffectSourceProps } from '@lolcalc/core/specifics';

interface IConfigElDefBase<T extends IGameAbilityId = IGameAbilityId> {
	abilityId: T;
	property: PropertyKey;
	label: string;
	onUpdate?: IExtraOnValueUpdate;
	effectControlsProps?: IEffectControlsProps<any>;
	selectEffectSourceProps?: ISelectEffectSourceProps;
	tooltip?: string;
	inactive?: IExtraInactiveFn;
}

export interface INumberConfigElDef<T extends IGameAbilityId = IGameAbilityId> extends IConfigElDefBase<T> {
	readonly kind: 'number';
	min?: number;
	max?: MaybeRef<number> | ((self: DamageSource) => Promise<number> | MaybeRef<number>);
	step?: MaybeRef<number> | ((self: DamageSource) => MaybeRef<number>);
}

export interface IProgressConfigElDef<T extends IGameAbilityId = IGameAbilityId> extends IConfigElDefBase<T> {
	readonly kind: 'progress';
	getDerivedValue: (progress: number, self: DamageSource) => number;
	derivedSymbolSuffix: string;
	max?: number;
}

export interface IBooleanConfigElDef<T extends IGameAbilityId = IGameAbilityId> extends IConfigElDefBase<T> {
	readonly kind: 'boolean';
	labelPrefixApply: boolean;
	labelAppendOnTarget: boolean;
	variantImgIndex?: IAbilityImgIndexGetter<any, any>;
}

export interface IEnumConfigElDef<T extends IGameAbilityId = IGameAbilityId> extends Omit<IConfigElDefBase<T>, 'effectControlsProps' | 'inactive'> {
	readonly kind: 'enum';
	options: MaybeRef<[value: number, label: string | number][]>;
	variantImgIndex?: IAbilityImgIndexGetter<any, any>;
}

export type IConfigElDef = INumberConfigElDef | IProgressConfigElDef | IBooleanConfigElDef | IEnumConfigElDef;
export type IConfigElEntry = IConfigElDef | Component;

export function isConfigElDef(entry: IConfigElEntry): entry is IConfigElDef {
	return 'kind' in entry && 'abilityId' in entry;
}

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
): INumberConfigElDef<T> {
	return {
		kind: 'number',
		abilityId,
		property,
		label,
		min,
		max,
		step,
		onUpdate,
		effectControlsProps,
		selectEffectSourceProps,
		tooltip,
		inactive,
	};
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
): IProgressConfigElDef<T> {
	return {
		kind: 'progress',
		abilityId,
		property,
		label,
		getDerivedValue,
		effectControlsProps,
		selectEffectSourceProps,
		derivedSymbolSuffix,
		onUpdate,
		max,
		inactive,
	};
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
): IBooleanConfigElDef<T> {
	return {
		kind: 'boolean',
		abilityId,
		property,
		label,
		labelPrefixApply,
		labelAppendOnTarget,
		tooltip,
		onUpdate,
		effectControlsProps,
		selectEffectSourceProps,
		inactive,
		variantImgIndex,
	};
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
): IEnumConfigElDef<T> {
	return {
		kind: 'enum',
		abilityId,
		property,
		label,
		options,
		selectEffectSourceProps,
		variantImgIndex,
		onUpdate,
		tooltip,
	};
}

type TupleKeys<T extends readonly unknown[]> = Exclude<keyof T, keyof any[]>;
type TupleIndexes<T extends readonly unknown[]> = number extends T['length'] ? number : TupleKeys<T> extends `${infer N extends number}` ? N : never;
type DataKeys<T> = T extends any[] ? TupleIndexes<T> : keyof T;
