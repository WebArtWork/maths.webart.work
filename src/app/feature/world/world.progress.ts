/**
 * Progress in the World, kept in this browser: how many practice problems were solved at each
 * theory's table. A table counts as solved after its first correct answer.
 */

const KEY = 'maths_world';

export interface WorldProgress {
	/** Correct answers at each table, by theory slug. */
	solved: Record<string, number>;
}

export function loadProgress(): WorldProgress {
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as WorldProgress | null;
		if (saved && saved.solved && typeof saved.solved === 'object') return saved;
	} catch {
		// a damaged entry starts over
	}
	return { solved: {} };
}

export function saveProgress(progress: WorldProgress): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(progress));
	} catch {
		// storage full or blocked: progress lasts for this visit only
	}
}

export function isSolved(progress: WorldProgress, slug: string): boolean {
	return (progress.solved[slug] ?? 0) > 0;
}

/** How many of the given tables are solved. */
export function solvedCount(progress: WorldProgress, slugs: string[]): number {
	return slugs.filter((slug) => isSolved(progress, slug)).length;
}

/** A copy of the progress with one more correct answer at a table. */
export function withSolved(progress: WorldProgress, slug: string): WorldProgress {
	return { solved: { ...progress.solved, [slug]: (progress.solved[slug] ?? 0) + 1 } };
}
