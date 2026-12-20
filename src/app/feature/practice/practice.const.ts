/** Every new learner starts here; the rating never drops below the floor. */
export const START_RATING = 400;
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
	/** The rating needed to reach it: the rank follows the rating, so it drops when the rating does. */
	from: number;
}

/** XP: 1 for every answer, 3 more for a correct one. It rewards the work and never moves the rating or the rank. */
export const XP = { attempt: 1, correct: 3 } as const;

/** A new learner starts at 400 with problems like 5 + 12. School problems are rated 900, 1100 and 1300 by level. */
export const RANKS: Rank[] = [
	{ name: 'Counter', nameUa: 'Лічильник', from: 0 },
	{ name: 'Adder', nameUa: 'Сумівник', from: 500 },
	{ name: 'Multiplier', nameUa: 'Множник', from: 700 },
	{ name: 'Algebraist', nameUa: 'Алгебраїст', from: 900 },
	{ name: 'Analyst', nameUa: 'Аналітик', from: 1100 },
	{ name: 'Mathematician', nameUa: 'Математик', from: 1300 },
];

export interface RankProgress {
	rank: Rank;
	next: Rank | null;
	/** Rating still needed for the next rank; 0 at the top. */
	toNext: number;
	/** Share of the way from this rank to the next, 0 to 1; 1 at the top. */
	share: number;
}

export function rankOf(rating: number): RankProgress {
	let index = 0;
	while (RANKS[index + 1] && rating >= RANKS[index + 1].from) index++;
	const rank = RANKS[index];
	const next = RANKS[index + 1] ?? null;
	if (!next) return { rank, next, toNext: 0, share: 1 };
	return { rank, next, toNext: next.from - rating, share: (rating - rank.from) / (next.from - rank.from) };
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
