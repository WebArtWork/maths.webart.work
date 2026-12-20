import { createRng } from '../practice/practice.util';
import { TEMPLATES } from '../practice/practice.templates';
import { RoundResult, StandingRow } from './online.interface';

/**
 * The problems of a round, as ids (`template:seed`) that PracticeService.build turns back into problems.
 * The same seed, scope and count always give the same list, so every player races on the same problems,
 * from the easy ones to the hard ones, and nothing but those three numbers is saved.
 */
export function roundProblems(seed: number, scope: string, count: number): string[] {
	const pool = TEMPLATES.filter((template) => scope === 'mixed' || template.group === scope);
	if (!pool.length) return [];
	const rng = createRng(seed);
	const ids: { id: string; rating: number }[] = [];
	// every problem type once before any repeats, so a round is varied
	while (ids.length < count) {
		for (const template of rng.shuffle(pool)) {
			if (ids.length >= count) break;
			ids.push({ id: `${template.id}:${rng.int(1, 999_999_999)}`, rating: template.rating });
		}
	}
	// stable sort by problem rating: easier first, ties keep the shuffled order
	return ids.sort((a, b) => a.rating - b.rating).map((item) => item.id);
}

/**
 * The ranking: most correct answers first, then the fastest finish. A player who is still going ranks
 * below the ones who finished with the same number correct.
 */
export function standings(results: RoundResult[]): StandingRow[] {
	const rows = results.map((result) => ({
		...result,
		timeMs: result.finishedAt && result.startedAt ? Math.max(0, result.finishedAt.getTime() - result.startedAt.getTime()) : null,
		rank: 0,
	}));
	rows.sort((a, b) => {
		if (b.correct !== a.correct) return b.correct - a.correct;
		if (a.timeMs !== null && b.timeMs !== null) return a.timeMs - b.timeMs;
		if (a.timeMs !== null) return -1;
		if (b.timeMs !== null) return 1;
		return b.answered - a.answered;
	});
	let previous: StandingRow | null = null;
	rows.forEach((row, index) => {
		const tied = previous && previous.correct === row.correct && previous.timeMs === row.timeMs;
		row.rank = tied ? previous!.rank : index + 1;
		previous = row;
	});
	return rows;
}
