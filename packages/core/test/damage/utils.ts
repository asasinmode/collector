import assert from 'node:assert';
import type { IBasicAttackVarsOptions } from '@lolcalc/core/calculate/damage.ts';
import { sourceDamageBasicAttackVars } from '@lolcalc/core/calculate/damage.ts';
import type { DamageSource, IComputeEffectResultVariablesOptions, IOverrides } from '@lolcalc/core/DamageSource.ts';
import { computeEffectResultVariables } from '@lolcalc/core/DamageSource.ts';
import { applyEffectsFromTo } from '@lolcalc/core/specifics/effect.ts';
import type { IChampionId } from '@lolcalc/data/types';
import type { EffectObjectName, IBasicAttackVars, IChampionAbilityKey } from '@lolcalc/shared';
import { toValue } from 'vue';
import { setupDamageSource } from '../utils.ts';

export type IBasicAttackProperty = Exclude<keyof IBasicAttackVars, 'meta'>;

export interface IDamageHitExpectation<T = number> {
	/** normal floating screen / HP lost (`Math.floor`) */
	floor?: T;
	/** dummy "last hit" or crit floating screen (`Math.round`) */
	round?: T;
}

export interface IBasicAttackRoundedParts {
	total?: number;
	physical?: number;
	magic?: number;
	true?: number;
}

function logFailingSetup(damageSource: DamageSource, message: string) {
	console.error(`failing${message ? ` ${message}` : ''} setup: http://localhost:3000/?v=1&src=${damageSource.stringifiedData.value}&tgt=${damageSource.calculationDamageTarget.value?.stringifiedData.value ?? ''}`);
}

export async function setupDamagePair<S extends IChampionId, T extends IChampionId = 'TargetDummy'>(
	fixture: Parameters<typeof setupDamageSource>[0],
	sourceChampion: S,
	sourceOverrides: IOverrides<S> = {},
	targetChampion: T = 'TargetDummy' as T,
	targetOverrides: IOverrides<T> = {},
): Promise<{ damageSource: DamageSource<S>; damageTarget: DamageSource<T>; refreshTarget: () => void }> {
	const damageSource = await setupDamageSource(fixture, sourceChampion, sourceOverrides);
	const damageTarget = await setupDamageSource(fixture, targetChampion, targetOverrides);
	damageSource.isResultsCopy = true;
	damageTarget.isResultsCopy = true;
	function refreshTarget() {
		for (const effect of damageTarget.appliedEffects.value.slice()) {
			if (effect.source.value === damageSource) {
				damageTarget.removeEffect(effect.abilityId.id);
			}
		}
		applyEffectsFromTo(damageSource, damageTarget);
	}
	applyEffectsFromTo(damageSource, damageTarget);
	damageTarget.calculationDamageTarget.value = damageSource;
	damageSource.calculationDamageTarget.value = damageTarget;
	return { damageSource, damageTarget, refreshTarget };
}

export function assertRoundedHit(actual: number, expected: IDamageHitExpectation, damageSource: DamageSource, message = '') {
	try {
		if (expected.floor !== undefined) {
			assert.strictEqual(Math.floor(actual), expected.floor, `${message ? `${message} ` : ''}(floor of ${actual})`);
		}
		if (expected.round !== undefined) {
			assert.strictEqual(Math.round(actual), expected.round, `${message ? `${message} ` : ''}(round of ${actual})`);
		}
	} catch (e) {
		logFailingSetup(damageSource, message);
		throw e;
	}
}

export function assertAbilityDamage(damageSource: DamageSource, abilityKey: IChampionAbilityKey, variable: string, expected: IDamageHitExpectation, message = '', variantIndex = 0) {
	assertRoundedHit(damageSource.computed.abilities.value[abilityKey][variantIndex]?.variables.get(variable)?.value as number, expected, damageSource, message || `${abilityKey}.${variable}`);
}

export function assertItemDamage(damageSource: DamageSource, itemId: string, variable: string, expected: IDamageHitExpectation, message = '') {
	const itemVariables = damageSource.computed.items.value.find((item) => item?.item.id === itemId)?.variables;
	assertRoundedHit((itemVariables?.get(variable)?.value ?? itemVariables?.values().find((itemVar) => itemVar.meta?.displayedName === variable)?.value) as number, expected, damageSource, message || `${itemId}.${variable}`);
}

export function assertDragonSoulDamage(damageSource: DamageSource, variable: string, expected: IDamageHitExpectation, message = '') {
	const variables = damageSource.computed.dragonSoulAbility.value?.variables;
	const entry = variables?.get(variable) ?? (variables && Array.from(variables.values()).find((v) => v.actualName === variable));
	assertRoundedHit(entry?.value as number, expected, damageSource, message || `dragonSoul.${variable}`);
}

export function assertEffectDamage(damageSource: DamageSource, effectObjectName: EffectObjectName, variable: string, expected: IDamageHitExpectation, message = '', options?: IComputeEffectResultVariablesOptions) {
	const resultVariables = options?.killingBlow
		? computeEffectResultVariables(damageSource, effectObjectName, options)
		: (toValue(damageSource.computed.effects.value.find((effect) => effect.abilityId.id === effectObjectName)?.resultVariables) ?? computeEffectResultVariables(damageSource, effectObjectName));
	assertRoundedHit(resultVariables?.get(variable)?.value as number, expected, damageSource, message || `${effectObjectName}.${variable}`);
}

function mapBasicAttackParts(vars: IBasicAttackVars[IBasicAttackProperty], fn: (n: number) => number) {
	return {
		total: fn(vars.total),
		physical: fn(vars.physical),
		magic: fn(vars.magic),
		true: fn(vars.true),
	};
}

export function assertBasicAttackDamage(damageSource: DamageSource, expected: IDamageHitExpectation<IBasicAttackRoundedParts>, message = '', property: IBasicAttackProperty = 'normal', options?: IBasicAttackVarsOptions) {
	const vars = options?.killingBlow ? sourceDamageBasicAttackVars(damageSource, options)[property] : damageSource.basicAttackVars.value[property];
	try {
		if (expected.floor) {
			assert.partialDeepStrictEqual(mapBasicAttackParts(vars, Math.floor), expected.floor, `${message ? `${message} ` : ''}(${property} floor)`);
		}
		if (expected.round) {
			assert.partialDeepStrictEqual(mapBasicAttackParts(vars, Math.round), expected.round, `${message ? `${message} ` : ''}(${property} round)`);
		}
	} catch (e) {
		logFailingSetup(damageSource, message);
		throw e;
	}
}
