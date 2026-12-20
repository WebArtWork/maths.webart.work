import { Bilingual } from '../theory/theory.interface';

/**
 * How a problem is answered:
 * - number: one value, typed as an integer, a decimal (dot or comma) or a fraction like 3/8
 * - roots: every value that fits, typed in any order, separated by ; or , or "and"
 * - choice: one option out of several
 * - multi: every correct option out of several
 */
export type ProblemKind = 'number' | 'roots' | 'choice' | 'multi';

/** One generated problem. It can be rebuilt from `id` alone, so a missed one can be asked again. */
export interface Problem {
	/** `<template>:<seed>` */
	id: string;
	template: string;
	/** The theory it practises, by number (see content/theories). */
	theory: number;
	/** The topic id from content/theory-groups.json. */
	group: string;
	level: number;
	/** A rating of the problem, like a player's: 1000 for 5 + 12 up to 1500 for early arithmetic, then 1600, 1800 and 2000 for the three levels of school maths. */
	rating: number;
	kind: ProblemKind;
	text: Bilingual;
	/** Language neutral options for choice and multi problems, e.g. "(2; +∞)". */
	options?: string[];
	/** number: the value. roots: every value. choice: the option index. multi: the option indexes. */
	answer: number | number[];
	solution: Bilingual;
}

export interface Template {
	id: string;
	theory: number;
	group: string;
	/** 0 for early arithmetic, 1 to 3 for the rest. */
	level: number;
	/** 1400 + 200 * level, or set by hand (1000 to 1500) for the early arithmetic. */
	rating: number;
	kind: ProblemKind;
	make(rng: Rng): Pick<Problem, 'text' | 'solution' | 'answer' | 'options'>;
}

/** A small seeded random generator, so the same seed gives the same problem. */
export interface Rng {
	/** An integer from a to b, both included. */
	int(a: number, b: number): number;
	pick<T>(items: readonly T[]): T;
	shuffle<T>(items: readonly T[]): T[];
}

/** What the learner did with one problem. */
export interface Attempt {
	id: string;
	correct: boolean;
	/** Share of the answer found, 0 to 1, for roots and multi problems. */
	score: number;
	at: number;
}

/** A missed problem waiting to be asked again. */
export interface MistakeItem {
	id: string;
	/** The step in REVIEW_DAYS this item is at. */
	step: number;
	/** When it is due, in ms. */
	due: number;
}
