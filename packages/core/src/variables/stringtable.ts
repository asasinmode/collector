import type { IVariableCalculateResult, IVariableValueResult } from '../specifics';

export interface IReplaceStringtableVariablesRV {
	replaced: string;
	stringtableVariables: Map<string, string>;
	unknownStringtableVariables: Map<string, Set<string>>;
}

export function replaceStringtableVariables(
	text: string,
	stringtable: Record<string, string> = {},
	/** either resolved dynamic variables or possible values of dynamic variables, see also the interface's itself documentation */
	dynamicVariables: {
		values?: Record<string, IVariableCalculateResult | (number | string)[]>;
	} = {},
	/** whether to wrap unknown variables in `<unknown>` */
	wrapUnknown = true,
	unknownStringtableVariables: Map<string, Set<string>> = new Map(),
	stringtableVariables: Map<string, string> = new Map(),
): IReplaceStringtableVariablesRV {
	if (!text.includes('{{')) {
		return { replaced: text, stringtableVariables, unknownStringtableVariables };
	}

	const replaced = text.replace(/\{\{ ?(.+?) ?\}\}/g, (_, name) => {
		let variableName = name.toLowerCase();

		const subVariableStartIndex = variableName.indexOf('@');
		if (~subVariableStartIndex) {
			const subVariablePrefix = variableName.slice(0, subVariableStartIndex);
			let subVariableName = variableName.slice(subVariableStartIndex + 1);
			subVariableName = subVariableName.slice(0, subVariableName.indexOf('@'));
			/* possibly should do it a different way, but for now it's sufficient
			 * it's to strip something like `spell.karmaq:isempowered` to `isempowered` */
			const colonIndex = subVariableName.indexOf(':');
			if (~colonIndex) {
				subVariableName = subVariableName.slice(colonIndex + 1);
			}

			const subVariableValue = dynamicVariables.values
				? subVariableName in dynamicVariables.values
					? dynamicVariables.values[subVariableName]
					: Object.entries(dynamicVariables.values).find(([key]) => key.toLowerCase() === subVariableName)?.[1]
				: undefined;

			if (subVariableValue !== undefined) {
				/** non-IVariableValueResult array branch means it's most likely scripts/updateData and it's being used to get all of the possible values for this variable to save in the champion's stringtable */
				if (Array.isArray(subVariableValue)) {
					const possibleValues = typeof subVariableValue[0] === 'object' ? subVariableValue.flatMap((variable) => (variable as IVariableValueResult).value) : (subVariableValue as (string | number)[]);
					for (const possibleSubVariableValue of possibleValues) {
						const possibleValueVariableName = `${subVariablePrefix}${possibleSubVariableValue}`;
						if (stringtableVariables.has(possibleValueVariableName)) {
							continue;
						}

						const possibleValueText = stringtable[possibleValueVariableName];
						if (!possibleValueText) {
							addUnknownStringtableVariable(unknownStringtableVariables, variableName, possibleValueVariableName);
							continue;
						}

						const { replaced } = replaceStringtableVariables(possibleValueText, stringtable, dynamicVariables, wrapUnknown, unknownStringtableVariables, stringtableVariables);
						stringtableVariables.set(possibleValueVariableName, replaced);

						if (replaced.includes('{{')) {
							replaceStringtableVariables(replaced, stringtable, dynamicVariables, wrapUnknown, unknownStringtableVariables, stringtableVariables);
						}
					}

					return `{{${name}}}`;
					// TODO possibly have to handle array values too, forgot where this todo came from
				} else if (typeof subVariableValue === 'number' || typeof subVariableValue === 'string') {
					variableName = `${subVariablePrefix}${subVariableValue}`;
				} else if (typeof subVariableValue.value === 'number' || typeof subVariableValue.value === 'string') {
					variableName = `${subVariablePrefix}${subVariableValue.value}`;
				}
			}
		}

		const value = stringtable[variableName] ?? stringtableVariables.get(variableName);

		if (value === undefined) {
			addUnknownStringtableVariable(unknownStringtableVariables, name, variableName);
			return wrapUnknown ? `<unknown>{{${name}}}</unknown>` : `{{${name}}}`;
		}

		if (value.includes('{{')) {
			const { replaced } = replaceStringtableVariables(value, stringtable, dynamicVariables, wrapUnknown, unknownStringtableVariables, stringtableVariables);
			stringtableVariables.set(variableName, replaced);
			return replaced;
		}

		stringtableVariables.set(variableName, value);
		return value;
	});

	return { replaced, stringtableVariables, unknownStringtableVariables };
}

/** for detecting stringtable variables with nested game variables like `{{ Spell_AkshanW_Tooltip_@GameModeInteger@ }}` or `{{Spell_KarmaW_Tooltip_@spell.KarmaQ:IsEmpowered@}}` */
export function hasDynamicStringtablePlaceholder(text: string, stringtable: Record<string, string> = {}, visited: Set<string> = new Set()): boolean {
	if (!text.includes('{{')) {
		return false;
	}
	const regex = /\{\{ ?(.+?) ?\}\}/g;
	let match: RegExpExecArray | null;
	while ((match = regex.exec(text)) !== null) {
		const name = match[1]!;
		if (name.includes('@')) {
			return true;
		}
		const key = name.toLowerCase();
		if (!visited.has(key)) {
			visited.add(key);
			const value = stringtable[key];
			if (value && hasDynamicStringtablePlaceholder(value, stringtable, visited)) {
				return true;
			}
		}
	}
	return false;
}

function addUnknownStringtableVariable(map: Map<string, Set<string>>, rawName: string, resolvedName: string) {
	const set = map.get(rawName);
	set ? set.add(resolvedName) : map.set(rawName, new Set([resolvedName]));
}
