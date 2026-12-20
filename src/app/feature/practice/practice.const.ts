/** Every new learner starts here; the rating never drops below the floor. */
export const START_RATING = 1000;
export const MIN_RATING = 100;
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

/** The EduDB standard start is 1000, which is where first-grade problems like 5 + 12 are rated. School problems are rated 1600, 1800 and 2000 by level. */
export const RANKS: Rank[] = [
	{ name: 'Counter', nameUa: 'Лічильник', from: 0 },
	{ name: 'Adder', nameUa: 'Сумівник', from: 1100 },
	{ name: 'Multiplier', nameUa: 'Множник', from: 1250 },
	{ name: 'Algebraist', nameUa: 'Алгебраїст', from: 1450 },
	{ name: 'Analyst', nameUa: 'Аналітик', from: 1650 },
	{ name: 'Mathematician', nameUa: 'Математик', from: 1850 },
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
 * The EduDB standard rating change for one answer (no Elo, that is chess only). `score` is 1 for solved, 0 for
 * missed, or the share found. A hard problem gives more for a correct answer and costs less when missed;
 * an easy one gives less and costs more. From +8 / -20 at 1000 to +20 / -8 at 2000 and above.
 */
export function ratingChange(player: number, problem: number, score: number): number {
	const weight = Math.min(1, Math.max(0, (problem - 1000) / 1000));
	const gain = 8 + 12 * weight;
	const loss = 20 - 12 * weight;
	const delta = Math.round(score * gain - (1 - score) * loss) || (score >= 0.5 ? 1 : -1);
	return Math.max(MIN_RATING, player + delta) - player;
}
