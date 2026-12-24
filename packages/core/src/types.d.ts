import type { IChampionAbilityKey } from '@lolcalc/shared';

/** creates a union of all variable properties detected on an item */
export type DetectItemVariables<T> =
	| (T extends { dataValues: object } ? keyof T['dataValues'] & string : never)
	| (T extends { stringCalculations: object } ? keyof T['stringCalculations'] & string : never)
	| (T extends { itemCalculations: object } ? keyof T['itemCalculations'] & string : never)
	| (T extends { effectAmount: readonly unknown[] } ? IEffectAmountKeyMap[keyof IEffectAmountKeyMap] : never);

/** creates a union of all variable properties detected on a champion */
export type DetectChampionVariables<T, AbilityKey extends IChampionAbilityKey = IChampionAbilityKey, U = T['abilities'][AbilityKey]['variants'][number]> =
	| (U extends { dataValues: any } ? keyof U['dataValues'] & string : never)
	| (U extends { spellCalculations: any } ? keyof U['spellCalculations'] & string : never)
	| (U extends { effectAmount: any } ? IEffectAmountKeys<U['effectAmount']> : never);

interface IEffectAmountKeyMap {
	'0': 'Effect1Amount';
	'1': 'Effect2Amount';
	'2': 'Effect3Amount';
	'3': 'Effect4Amount';
	'4': 'Effect5Amount';
	'5': 'Effect6Amount';
	'6': 'Effect7Amount';
	'7': 'Effect8Amount';
	'8': 'Effect9Amount';
	'9': 'Effect10Amount';
	'10': 'Effect11Amount';
	'11': 'Effect12Amount';
	'12': 'Effect13Amount';
}

/** for turning `effectAmount: number[]` in data to `'EffectAmount1' | 'EffectAmount2'` keys for variables */
type IEffectAmountKeys<T> = T extends object ? IEffectAmountKeyMap[keyof T & keyof IEffectAmountKeyMap] : never;
