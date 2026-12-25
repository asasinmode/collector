import { ALL_DRAGON_NAMES, CHAMPION_KEY_TO_ID, CHAMPIONS, ITEMS } from '@lolcalc/data';
import type { IChampionId, IDragonName } from '@lolcalc/data/types';
import type { EffectObjectName, IChampionAbilityKey, TAbilityType } from '@lolcalc/shared';
import { AbilityType, ALL_ABILITY_TYPES, ALL_CHAMPION_ABILITY_KEYS, EFFECT_STRINGIFY_ID_TO_OBJECT_NAME, EFFECT_STRINGIFY_IDS } from '@lolcalc/shared';
import { markRaw } from 'vue';

export interface IChampionAbilityId<Id extends IChampionId = IChampionId, AbilityKey extends IChampionAbilityKey = IChampionAbilityKey, AbilityVariantIndex extends number = number> {
	type: (typeof AbilityType)['champion'];
	id: Id;
	abilityKey: AbilityKey;
	abilityVariantIndex: AbilityVariantIndex;
}

export interface IItemAbilityId<Id extends string = string> {
	type: (typeof AbilityType)['item'];
	/** item id */
	id: Id;
}

export interface IEffectAbilityId<Id extends EffectObjectName = EffectObjectName> {
	type: (typeof AbilityType)['effect'];
	id: Id;
}

export interface IDragonAbilityId<Id extends IDragonName = IDragonName, Subtype extends 'stack' | 'soul' = 'stack' | 'soul'> {
	type: (typeof AbilityType)['dragon'];
	id: Id;
	subtype: Subtype;
}

export type IGameAbilityId = IChampionAbilityId | IItemAbilityId | IEffectAbilityId | IDragonAbilityId;

export class GameAbilityId {
	static build<Id extends IChampionId, AbilityKey extends IChampionAbilityKey, AbilityVariantIndex extends number>(
		type: 'champion',
		id: Id,
		abilityKey: AbilityKey,
		abilityVariantIndex: AbilityVariantIndex,
	): IChampionAbilityId<Id, AbilityKey, AbilityVariantIndex>;
	static build<Id extends string>(type: 'item', id: Id): IItemAbilityId<Id>;
	static build<Id extends EffectObjectName>(type: 'effect', id: Id): IEffectAbilityId<Id>;
	static build<Id extends IDragonName, Subtype extends 'stack' | 'soul'>(type: 'dragon', id: Id, subtype: Subtype): IDragonAbilityId<Id, Subtype>;
	static build(type: TAbilityType, id: string, abilityKey?: IChampionAbilityKey | 'stack' | 'soul', abilityVariantIndex?: number): IGameAbilityId {
		if (type === AbilityType.champion) {
			return markRaw({
				type,
				id: id as IChampionId,
				abilityKey: abilityKey! as IChampionAbilityKey,
				abilityVariantIndex: abilityVariantIndex!,
			});
		}

		if (type === AbilityType.dragon) {
			return markRaw({ type, id: id as IDragonName, subtype: abilityKey as 'stack' | 'soul' });
		}

		return markRaw({ type, id }) as IEffectAbilityId | IItemAbilityId;
	}

	/**
	 * for champion: `${typeIndex}-${championId}-${abilityKeyIndex}-${abilityVariantIndex}`
	 * for item: `${typeIndex}-${itemId}`
	 * for effect: `${typeIndex}-${effectStringifyId}`
	 *
	 * `typeIndex` is `ALL_ABILITY_TYPES.indexOf(type)`
	 * `abilityKeyIndex` is `ALL_CHAMPION_ABILITY_KEYS.indexOf(abilityKey)`
	 * `effectStringifyId` is `EFFECT_STRINGIFY_IDS[id]`
	 */
	static stringify(id: IGameAbilityId): string {
		const typeIndex = ALL_ABILITY_TYPES.indexOf(id.type);
		if (id.type === AbilityType.champion) {
			return [typeIndex, CHAMPIONS[id.id].key, ALL_CHAMPION_ABILITY_KEYS.indexOf(id.abilityKey), id.abilityVariantIndex].join('-');
		}

		if (id.type === AbilityType.effect) {
			return [typeIndex, EFFECT_STRINGIFY_IDS[id.id]].join('-');
		}

		if (id.type === AbilityType.dragon) {
			return [typeIndex, ALL_DRAGON_NAMES.indexOf(id.id), id.subtype === 'stack' ? 0 : 1].join('-');
		}

		return `${typeIndex}-${id.id}`;
	}

	/** `undefined` when the ability couldn't be parsed, like when a nonexistent champion key is used */
	static parse(value: string): IGameAbilityId | undefined {
		const [rawType, id, rawAbilityKeyIndex, rawAbilityVariantIndex] = value.split('-');
		if (!id) {
			return;
		}

		const typeIndex = parseIntParam(rawType);
		const type = typeIndex !== undefined ? ALL_ABILITY_TYPES[typeIndex] : undefined;

		if (type === AbilityType.champion) {
			const championId = CHAMPION_KEY_TO_ID[id];
			const abilityKeyIndex = parseIntParam(rawAbilityKeyIndex);
			const abilityKey = abilityKeyIndex !== undefined ? ALL_CHAMPION_ABILITY_KEYS[abilityKeyIndex] : undefined;
			const abilityVariantIndex = parseIntParam(rawAbilityVariantIndex);
			if (!championId || !(championId in CHAMPIONS) || !abilityKey || abilityVariantIndex === undefined) {
				return;
			}
			return GameAbilityId.build(type, championId, abilityKey, abilityVariantIndex);
		}

		if (type === AbilityType.item) {
			return id in ITEMS ? GameAbilityId.build(type, id) : undefined;
		}

		if (type === AbilityType.effect) {
			const effectObjectName = EFFECT_STRINGIFY_ID_TO_OBJECT_NAME[id];
			return effectObjectName ? GameAbilityId.build(type, effectObjectName) : undefined;
		}

		if (type === AbilityType.dragon) {
			const dragonIndex = parseIntParam(id);
			const dragon = dragonIndex !== undefined ? ALL_DRAGON_NAMES[dragonIndex] : undefined;
			const subtypeIndex = parseIntParam(rawAbilityKeyIndex);
			if (!dragon || subtypeIndex === undefined) {
				return;
			}
			return GameAbilityId.build(type, dragon, subtypeIndex ? 'soul' : 'stack');
		}

		return undefined;
	}

	static isSame(id1: IGameAbilityId, id2: IGameAbilityId): boolean {
		if (id1.type !== id2.type || id1.id !== id2.id) {
			return false;
		}

		if (id1.type === AbilityType.champion) {
			return id1.abilityKey === (id2 as IChampionAbilityId).abilityKey && id1.abilityVariantIndex === (id2 as IChampionAbilityId).abilityVariantIndex;
		}

		if (id1.type === AbilityType.dragon) {
			return id1.subtype === (id2 as IDragonAbilityId).subtype;
		}

		return true;
	}
}

function parseIntParam(raw?: string): number | undefined {
	if (!raw) {
		return undefined;
	}
	const parsed = Number.parseInt(raw);
	return Number.isNaN(parsed) ? undefined : parsed;
}
