import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { DRAGON_SPECIFICS } from '@lolcalc/core/specifics/dragon';
import type { IDragonName } from '@lolcalc/data/types';
import { AbilityType } from '@lolcalc/shared/index';
import type { IConfigElDef } from '~/utils/component';

export const DRAGON_CONFIG_ELS: Partial<Record<IDragonName, { stack?: IConfigElDef | IConfigElDef[]; soul?: IConfigElDef | IConfigElDef[] }>> = {
	Cloud: {
		stack: booleanConfigEl(GameAbilityId.build(AbilityType.dragon, 'Cloud', 'stack'), 'isOOC', 'is out of combat', false),
		soul: booleanConfigEl(GameAbilityId.build(AbilityType.dragon, 'Cloud', 'soul'), 'hasUlted', 'bonus ms after ult'),
	},
	Hextech: {
		soul: progressConfigEl(GameAbilityId.build(AbilityType.dragon, 'Hextech', 'soul'), 'hextechTagged', 'apply lightning slow on target', DRAGON_SPECIFICS.Hextech.soul.extraDerivedValue),
	},
};
