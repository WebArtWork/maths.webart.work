import indexData from '../../../data/theory/theories-index.json';
import groupData from '../../../data/theory/groups.json';
import { TheoryGroup, TheoryIndexItem } from './theory.interface';

export const THEORY_INDEX = indexData as TheoryIndexItem[];
export const THEORY_GROUPS = groupData as TheoryGroup[];
export function groupOf(n: number): TheoryGroup {
	return THEORY_GROUPS.find((group) => n >= group.from && n <= group.to)!;
}
export function theoryByNumber(n: number): TheoryIndexItem | undefined {
	return THEORY_INDEX.find((theory) => theory.n === n);
}
export const THEORY_INTRO = [
	'Every theory has a short version and a detailed explanation with rules, a worked example and the common mistakes.',
	'Read the short version first. Try the worked example yourself before checking the solution.',
];
