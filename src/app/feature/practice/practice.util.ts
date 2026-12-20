import { Problem, Rng } from './practice.interface';

/** mulberry32: small, fast and good enough for problem numbers. */
export function createRng(seed: number): Rng {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
	return {
		int,
		pick: (items) => items[int(0, items.length - 1)],
		shuffle: (items) => {
			const copy = [...items];
			for (let i = copy.length - 1; i > 0; i--) {
				const j = int(0, i);
				[copy[i], copy[j]] = [copy[j], copy[i]];
			}
			return copy;
		},
	};
}

/** "3/8", "-2,5", "1.25", "−4" (with a minus sign) to a number; NaN when it is not one. */
export function parseNumber(input: string): number {
	const text = input.trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
	if (!text) return NaN;
	const fraction = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(text);
	if (fraction) return Number(fraction[2]) === 0 ? NaN : Number(fraction[1]) / Number(fraction[2]);
	return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
}

/** Several numbers separated by ; , or "and"/"і"/"та". A comma between digits with a space after it separates. */
export function parseNumbers(input: string): number[] {
	return input
		.replace(/\b(and|і|та)\b/gi, ';')
		.replace(/,\s+/g, ';')
		.split(/[;|]/)
		.map((part) => parseNumber(part))
		.filter((value) => !Number.isNaN(value));
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

export interface Verdict {
	/** Whether the answer is fully right. */
	correct: boolean;
	/** Share of the answer found, 0 to 1. */
	score: number;
	/** The input could not be read as an answer; nothing is recorded. */
	unreadable?: boolean;
}

/** `input` is the typed text for number and roots; the chosen option indexes for choice and multi. */
export function check(problem: Problem, input: string | number[]): Verdict {
	switch (problem.kind) {
		case 'number': {
			const value = parseNumber(String(input));
			if (Number.isNaN(value)) return { correct: false, score: 0, unreadable: true };
			const ok = close(value, problem.answer as number);
			return { correct: ok, score: ok ? 1 : 0 };
		}
		case 'roots': {
			const values = parseNumbers(String(input));
			if (!values.length) return { correct: false, score: 0, unreadable: true };
			const answer = problem.answer as number[];
			const found = answer.filter((root) => values.some((value) => close(value, root))).length;
			const extra = values.filter((value) => !answer.some((root) => close(value, root))).length;
			const ok = found === answer.length && extra === 0;
			return { correct: ok, score: ok ? 1 : Math.max(0, (found - extra) / answer.length) };
		}
		case 'choice': {
			const chosen = input as number[];
			if (!chosen.length) return { correct: false, score: 0, unreadable: true };
			const ok = chosen[0] === problem.answer;
			return { correct: ok, score: ok ? 1 : 0 };
		}
		case 'multi': {
			const chosen = input as number[];
			if (!chosen.length) return { correct: false, score: 0, unreadable: true };
			const answer = problem.answer as number[];
			const hits = chosen.filter((index) => answer.includes(index)).length;
			const wrong = chosen.length - hits;
			const ok = hits === answer.length && wrong === 0;
			return { correct: ok, score: ok ? 1 : Math.max(0, (hits - wrong) / answer.length) };
		}
	}
}

/** The correct answer as text, for showing after a miss. */
export function answerText(problem: Problem): string {
	const format = (value: number) => String(Math.round(value * 1e6) / 1e6);
	switch (problem.kind) {
		case 'number':
			return format(problem.answer as number);
		case 'roots':
			return (problem.answer as number[]).map(format).join('; ');
		case 'choice':
			return problem.options![problem.answer as number];
		case 'multi':
			return (problem.answer as number[]).map((index) => problem.options![index]).join('; ');
	}
}
