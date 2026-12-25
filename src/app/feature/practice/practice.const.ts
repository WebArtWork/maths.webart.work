import { Rank } from '@wawjs/edu-practice';

/** The EduDB standard start is 1000, which is where first-grade problems like 5 + 12 are rated. School problems are rated 1600, 1800 and 2000 by level. */
export const RANKS: Rank[] = [
	{ name: 'Counter', nameUa: 'Лічильник', from: 0 },
	{ name: 'Adder', nameUa: 'Сумівник', from: 1100 },
	{ name: 'Multiplier', nameUa: 'Множник', from: 1250 },
	{ name: 'Algebraist', nameUa: 'Алгебраїст', from: 1450 },
	{ name: 'Analyst', nameUa: 'Аналітик', from: 1650 },
	{ name: 'Mathematician', nameUa: 'Математик', from: 1850 },
];
