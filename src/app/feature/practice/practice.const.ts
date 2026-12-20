/** Every new learner starts here; the rating never drops below the floor. */
export const START_RATING = 1000;
export const MIN_RATING = 100;
/** Answers played with the faster K, while the rating finds its level. */
export const PROVISIONAL = 20;
/** A missed problem comes back after these many days: the step it is on, then the next, then gone. */
export const REVIEW_DAYS = [1, 3, 7] as const;
/** Problems in one practice round. */
export const ROUND_SIZE = 10;

export interface Rank {
	name: string;
	nameUa: string;
	/** XP needed to reach it. */
	from: number;
}

/** XP: 1 for every answer, 3 more for a correct one. It rewards the work, never moves the rating. */
export const XP = { attempt: 1, correct: 3 } as const;

export const RANKS: Rank[] = [
	{ name: 'Counter', nameUa: 'Лічильник', from: 0 },
	{ name: 'Adder', nameUa: 'Сумівник', from: 100 },
	{ name: 'Multiplier', nameUa: 'Множник', from: 300 },
	{ name: 'Algebraist', nameUa: 'Алгебраїст', from: 700 },
	{ name: 'Analyst', nameUa: 'Аналітик', from: 1500 },
	{ name: 'Mathematician', nameUa: 'Математик', from: 3000 },
];

export interface RankProgress {
	rank: Rank;
	next: Rank | null;
	/** XP still needed for the next rank; 0 at the top. */
	toNext: number;
	/** Share of the way from this rank to the next, 0 to 1; 1 at the top. */
	share: number;
}

export function rankOf(xp: number): RankProgress {
	let index = 0;
	while (RANKS[index + 1] && xp >= RANKS[index + 1].from) index++;
	const rank = RANKS[index];
	const next = RANKS[index + 1] ?? null;
	if (!next) return { rank, next, toNext: 0, share: 1 };
	return { rank, next, toNext: next.from - xp, share: (xp - rank.from) / (next.from - rank.from) };
}

/**
 * Elo change for one answer: `score` is 1 for solved, 0 for missed, or the share found.
 * Never 0, so every attempt moves the rating.
 */
export function ratingChange(player: number, answered: number, problem: number, score: number): number {
	const expected = 1 / (1 + 10 ** ((problem - player) / 400));
	const k = answered < PROVISIONAL ? 48 : 24;
	const delta = Math.round(k * (score - expected)) || (score >= 0.5 ? 1 : -1);
	return Math.max(MIN_RATING, player + delta) - player;
}
