import type ITwistedFate from '@lolcalc/data/files/champion/TwistedFate.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	variables: defineChampionVariables<'TwistedFate', typeof ITwistedFate>()({
		staticKnown: {
			GameModeInteger: [1],
		},
	}),
	passive: {
		variables: defineChampionVariables<'TwistedFate', typeof ITwistedFate, 'passive'>()({
			staticKnown: {
				f1: [],
				f2: [],
			},
			uninteresting: ['f1', 'f2'],
		}),
	},
} satisfies IChampionSpecific<'TwistedFate'>;
