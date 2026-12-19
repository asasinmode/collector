import type { TUi } from '@lolcalc/data';
import { TEXT, textureBgImageAttrs, UI } from '@lolcalc/data';
import type { IChampionStatName, INonPassiveAbilityKey } from '@lolcalc/shared';
import { CHAMPION_STAT_META } from '@lolcalc/shared';
import type { IChampionRole } from '@lolcalc/shared/types';

export interface IChampionStatDefValue {
	stat: IChampionStatName;
	/** if not present, `CHAMPION_STAT_META[stat].name` will be used */
	name?: string;
	valueSuffix?: string;
}

export interface IChampionStatDef {
	name: string;
	iconTextureKey: keyof TUi['playerStats'];
	iconAttrs: ReturnType<typeof textureBgImageAttrs>;
	description: string;
	values: IChampionStatDefValue[];
}

function defineStat(def: Omit<IChampionStatDef, 'iconAttrs'>): IChampionStatDef {
	return {
		...def,
		iconAttrs: textureBgImageAttrs(UI.playerStats[def.iconTextureKey]!, 20),
	};
}

export const SCOREBOARD_MINOR_STAT_DEFS: IChampionStatDef[] = [
	defineStat({
		name: 'Health | Resource Regeneration',
		description:
			'The amount of <scalehealth>Health</scalehealth> you regenerate over 5 seconds.<br/><br/>The amount of Ability resource you regenerate over 5 seconds (usually <scalemana>Mana</scalemana> or <scaleenergy>Energy</scaleenergy>).',
		iconTextureKey: 'healthResourceRegen',
		values: [
			{ stat: 'hpRegen', name: 'Health Regen' },
			{ stat: 'manaRegen', name: 'Resource Regen' },
		],
	}),
	defineStat({
		name: CHAMPION_STAT_META.healShieldPower.name,
		description: 'Increases the effectiveness of <healing>Heals</healing> and <shields>Shields</shields>.',
		iconTextureKey: 'healShieldPower',
		values: [{ stat: 'healShieldPower' }],
	}),
	defineStat({
		name: 'Lethality | Armor Penetration',
		description:
			"Ignores an amount of your target's <scalearmor>Armor</scalearmor> when applying <physicaldamage>physical damage</physicaldamage>.<br><br><scalelethality>Lethality</scalelethality> ignores a flat amount, <scalelethality>Armor Penetration</scalelethality> ignores a percentage amount",
		iconTextureKey: 'armorPen',
		values: [{ stat: 'lethality' }, { name: 'Armor Penetration', stat: 'percentArmorPen' }],
	}),
	defineStat({
		name: 'Magic Penetration',
		description: "Ignores an amount of your target's <scalemr>Magic Resist</scalemr> when applying <magicdamage>magic damage</magicdamage>.",
		iconTextureKey: 'magicPen',
		values: [
			{ name: 'Flat Magic Penetration', stat: 'flatMagicPen' },
			{ name: 'Magic Penetration', stat: 'percentMagicPen' },
		],
	}),
	defineStat({
		name: CHAMPION_STAT_META.lifeSteal.name,
		description: 'Returns a portion of the damage you deal with Attacks as <scalehealth>Health</scalehealth>.',
		iconTextureKey: 'lifeSteal',
		values: [{ stat: 'lifeSteal' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.omnivamp.name,
		description: 'Returns a portion of all damage you deal as <scalehealth>Health</scalehealth>.<br><br>Reduced to 20% effectiveness when dealing damage to minions or monsters.',
		iconTextureKey: 'omnivamp',
		values: [{ stat: 'omnivamp' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.attackRange.name,
		description: 'The distance at which you can Attack.',
		iconTextureKey: 'attackRange',
		values: [{ stat: 'attackRange', valueSuffix: 'units' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.tenacity.name,
		description: 'Reduces the duration of crowd control debuffs, such as <keyword>Slows</keyword> and <keyword>Stuns</keyword>.<br><br>Does not affect <keyword>Airborne</keyword> and <keyword>Suppression</keyword>.',
		iconTextureKey: 'tenacity',
		values: [{ stat: 'tenacity' }],
	}),
];

export const SCOREBOARD_MAJOR_STAT_DEFS: IChampionStatDef[] = [
	defineStat({
		name: CHAMPION_STAT_META.attackDamage.name,
		description: 'The amount of <physicaldamage>physical damage</physicaldamage> your Attack deal.<br><br>Also increases the amount of damage you deal with certain Abilities.',
		iconTextureKey: 'attackDamage',
		values: [{ stat: 'attackDamage' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.abilityPower.name,
		description: 'Increases the amount of damage you deal with most Abilities.',
		iconTextureKey: 'abilityPower',
		values: [{ stat: 'abilityPower' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.armor.name,
		description: 'Reduces the amount of <physicaldamage>physical damage</physicaldamage> you take.',
		iconTextureKey: 'armor',
		values: [{ stat: 'armor' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.magicResist.name,
		description: 'Reduces the amount of <magicdamage>magic damage</magicdamage> you take.',
		iconTextureKey: 'magicResist',
		values: [{ stat: 'magicResist' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.attackSpeed.name,
		description: 'Increases the rate at which you can Attack.<br><br>Ratio determines the effectiveness of bonus Attack Speed.',
		iconTextureKey: 'attackSpeed',
		values: [{ stat: 'bonusAttackSpeedPercent' }, { name: 'Attacks per second', stat: 'attackSpeed' }, { name: 'Ratio', stat: 'attackSpeedRatio' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.abilityHaste.name,
		description: 'Allows you to cast your Abilities more often',
		iconTextureKey: 'abilityHaste',
		values: [{ name: 'Current Ability Haste', stat: 'abilityHaste' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.critChance.name,
		description: 'Grants a change to deal 100% increased damage on each Attack.',
		iconTextureKey: 'crit',
		values: [{ stat: 'critChance' }],
	}),
	defineStat({
		name: CHAMPION_STAT_META.moveSpeed.name,
		description: 'The speed at which you travel.',
		iconTextureKey: 'moveSpeed',
		values: [{ stat: 'moveSpeed', valueSuffix: 'units per second' }],
	}),
];

export const SCOREBOARD_STAT_GROUPS: IChampionStatDef[][] = [SCOREBOARD_MINOR_STAT_DEFS, SCOREBOARD_MAJOR_STAT_DEFS];
export const NON_PASSIVE_ABILITY_KEYS: INonPassiveAbilityKey[] = ['q', 'w', 'e', 'r'];
export const ROLE_QUEST_OPTIONS: [IChampionRole, string][] = Object.keys(TEXT.roleQuests).map((role) => [role as IChampionRole, role]);

const levelOptionsCache = new Map<number, [number, string][]>();

export function getLevelOptions(maxLevel: number): [number, string][] {
	let options = levelOptionsCache.get(maxLevel);
	if (!options) {
		options = Array.from({ length: maxLevel }, (_, i) => [i + 1, `&nbsp;${i + 1}&nbsp;`]);
		levelOptionsCache.set(maxLevel, options);
	}
	return options;
}

const abilityLevelOptionsCache = new Map<number, { level: number }[]>();

export function getAbilityLevelOptions(maxLevel: number): { level: number }[] {
	let options = abilityLevelOptionsCache.get(maxLevel);
	if (!options) {
		options = Array.from({ length: maxLevel }, (_, index) => ({ level: index + 1 }));
		abilityLevelOptionsCache.set(maxLevel, options);
	}
	return options;
}
