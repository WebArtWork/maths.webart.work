import { Bilingual } from '../theory/theory.interface';
import { Rng, Template } from './practice.interface';

/**
 * Problem templates. Each one builds a fresh problem from a seeded random generator, with the text
 * and the worked solution in English and Ukrainian. The answer is computed from the same numbers as
 * the text, never typed in. `theory` is the number of the theory it practises (content/theories).
 */

const bi = (en: string, ua: string = en): Bilingual => ({ en, ua });

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const sup = (n: number) => String(n).replace(/\d/g, (digit) => SUP[+digit]);
const sub = (n: number) => String(n).replace(/\d/g, (digit) => SUB[+digit]);
const MINUS = '−';
const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const num = (n: number) => String(round(n)).replace('-', MINUS);
const numUa = (n: number) => num(n).replace('.', ',');
/** A number in both languages (Ukrainian uses the decimal comma). */
const both = (n: number) => ({ en: num(n), ua: numUa(n) });

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

/** "2x² − 3x + 1" from [coefficient, power] pairs, highest power first. */
function poly(terms: [number, number][], variable = 'x'): string {
	let text = '';
	for (const [coef, power] of terms) {
		if (coef === 0) continue;
		const abs = Math.abs(coef);
		const body = power === 0 ? String(abs) : `${abs === 1 ? '' : abs}${variable}${power > 1 ? sup(power) : ''}`;
		text += text ? ` ${coef < 0 ? MINUS : '+'} ${body}` : `${coef < 0 ? MINUS : ''}${body}`;
	}
	return text || '0';
}

/** "(x + 2)" or "(x − 5)" for the factor x − r. */
const factor = (root: number) => (root === 0 ? 'x' : `(x ${root < 0 ? '+' : MINUS} ${Math.abs(root)})`);
/** "base" for exponent 1, otherwise "base" with a superscript exponent. */
const pw = (base: number, exponent: number) => (exponent === 1 ? String(base) : `${base}${sup(exponent)}`);
/** "43/36" or "6/8 = 3/4": the fraction, and its reduced form only when that differs. */
const reduced = (a: number, b: number) => (fraction(a, b) === `${a}/${b}` ? `${a}/${b}` : `${a}/${b} = ${fraction(a, b)}`);
const fraction = (a: number, b: number) => {
	const g = gcd(a, b);
	const [p, q] = [a / g, b / g];
	return q === 1 ? String(p) : `${p}/${q}`;
};

const TRIPLES: [number, number, number][] = [
	[3, 4, 5],
	[5, 12, 13],
	[8, 15, 17],
	[7, 24, 25],
	[20, 21, 29],
	[6, 8, 10],
	[9, 12, 15],
];

type Make = Template['make'];
const t = (id: string, theory: number, group: string, level: 1 | 2 | 3, kind: Template['kind'], make: Make): Template => ({ id, theory, group, level, rating: 1400 + 200 * level, kind, make });
/** Early arithmetic (theory 27): level 0, rated by hand from 1000 (5 + 12) to 1500. `offset` is 0 to 500 above the start. */
const early = (id: string, offset: number, kind: Template['kind'], make: Make): Template => ({ id, theory: 27, group: 'basics', level: 0, rating: 1000 + (offset - 300), kind, make });

/** Random distinct integers. */
function distinct(rng: Rng, count: number, a: number, b: number): number[] {
	const values: number[] = [];
	while (values.length < count) {
		const value = rng.int(a, b);
		if (!values.includes(value)) values.push(value);
	}
	return values;
}

/** Options for a choice problem, shuffled, with the index of the right one. */
function choices(rng: Rng, correct: string, wrong: string[]) {
	const options = rng.shuffle([correct, ...wrong]);
	return { options, answer: options.indexOf(correct) };
}

export const TEMPLATES: Template[] = [
	// 27. Arithmetic with whole numbers (from the first grade up)
	early('add-to-20', 300, 'number', (rng) => {
		const a = rng.int(1, 19);
		const b = rng.int(1, 20 - a);
		const [x, y] = rng.pick([true, false]) ? [a, b] : [b, a];
		return {
			text: bi(`Calculate ${x} + ${y}.`, `Обчисліть ${x} + ${y}.`),
			answer: a + b,
			solution: bi(`Count on from the larger number: ${Math.max(a, b)} + ${Math.min(a, b)} = ${a + b}.`, `Додаємо до більшого числа: ${Math.max(a, b)} + ${Math.min(a, b)} = ${a + b}.`),
		};
	}),
	early('subtract-to-20', 350, 'number', (rng) => {
		const a = rng.int(3, 20);
		const b = rng.int(1, a - 1);
		return {
			text: bi(`Calculate ${a} ${MINUS} ${b}.`, `Обчисліть ${a} ${MINUS} ${b}.`),
			answer: a - b,
			solution: bi(`${a} ${MINUS} ${b} = ${a - b}, because ${a - b} + ${b} = ${a}.`, `${a} ${MINUS} ${b} = ${a - b}, бо ${a - b} + ${b} = ${a}.`),
		};
	}),
	early('compare-numbers', 400, 'choice', (rng) => {
		const [a, b] = distinct(rng, 2, 10, 99);
		const bigger = Math.max(a, b);
		const options = [String(a), String(b)];
		const [tensA, tensB] = [Math.floor(a / 10), Math.floor(b / 10)];
		const reason = tensA !== tensB ? [`${bigger} has more tens.`, `У ${bigger} більше десятків.`] : [`The tens are equal, and ${bigger} has more ones.`, `Десятків порівну, а в ${bigger} більше одиниць.`];
		return {
			text: bi(`Which number is greater: ${a} or ${b}?`, `Яке число більше: ${a} чи ${b}?`),
			options,
			answer: options.indexOf(String(bigger)),
			solution: bi(`Compare the tens first. ${reason[0]}`, `Спершу порівняйте десятки. ${reason[1]}`),
		};
	}),
	early('missing-addend', 400, 'number', (rng) => {
		const a = rng.int(1, 12);
		const b = rng.int(1, 20 - a);
		const total = a + b;
		const [x, y] = rng.pick([true, false]) ? [`${a} + ? = ${total}`, `${total} ${MINUS} ${a}`] : [`? + ${a} = ${total}`, `${total} ${MINUS} ${a}`];
		return {
			text: bi(`Find the missing number: ${x}.`, `Знайдіть пропущене число: ${x}.`),
			answer: b,
			solution: bi(`Take the known number away from the total: ${y} = ${b}.`, `Від суми віднімаємо відоме число: ${y} = ${b}.`),
		};
	}),
	early('add-to-100', 450, 'number', (rng) => {
		const a = rng.int(11, 89);
		const b = rng.int(3, 100 - a);
		const [tensA, onesA] = [Math.floor(a / 10) * 10, a % 10];
		const [tensB, onesB] = [Math.floor(b / 10) * 10, b % 10];
		return {
			text: bi(`Calculate ${a} + ${b}.`, `Обчисліть ${a} + ${b}.`),
			answer: a + b,
			solution: bi(
				`Add the tens and the ones: ${tensA} + ${tensB} = ${tensA + tensB} and ${onesA} + ${onesB} = ${onesA + onesB}. Together ${tensA + tensB + onesA + onesB}.`,
				`Додаємо десятки й одиниці: ${tensA} + ${tensB} = ${tensA + tensB} і ${onesA} + ${onesB} = ${onesA + onesB}. Разом ${tensA + tensB + onesA + onesB}.`,
			),
		};
	}),
	early('word-add-sub', 500, 'number', (rng) => {
		const things: [string, string][] = [
			['apples', 'яблук'],
			['books', 'книжок'],
			['stickers', 'наліпок'],
			['candies', 'цукерок'],
			['stamps', 'марок'],
			['pencils', 'олівців'],
		];
		const [en, ua] = rng.pick(things);
		const adding = rng.pick([true, false]);
		const a = adding ? rng.int(5, 20) : rng.int(10, 20);
		const b = adding ? rng.int(5, 20) : rng.int(5, a - 1);
		const answer = adding ? a + b : a - b;
		return {
			text: adding
				? bi(`Anna has ${a} ${en}. She gets ${b} more ${en}. How many ${en} does she have now?`, `Оля має ${a} ${ua}. Їй дали ще ${b} ${ua}. Скільки ${ua} тепер в Олі?`)
				: bi(`Anna has ${a} ${en}. She gives away ${b} ${en}. How many ${en} are left?`, `Оля має ${a} ${ua}. Вона віддала ${b} ${ua}. Скільки ${ua} залишилося?`),
			answer,
			solution: adding
				? bi(`Getting more means adding: ${a} + ${b} = ${answer}.`, `Додали ще, тож складаємо: ${a} + ${b} = ${answer}.`)
				: bi(`Giving away means taking away: ${a} ${MINUS} ${b} = ${answer}.`, `Віддали, тож віднімаємо: ${a} ${MINUS} ${b} = ${answer}.`),
		};
	}),
	early('subtract-to-100', 500, 'number', (rng) => {
		const a = rng.int(21, 99);
		const b = rng.int(3, a - 1);
		const tensB = Math.floor(b / 10) * 10;
		const onesB = b % 10;
		return {
			text: bi(`Calculate ${a} ${MINUS} ${b}.`, `Обчисліть ${a} ${MINUS} ${b}.`),
			answer: a - b,
			solution: bi(
				`Take away the tens and then the ones: ${a} ${MINUS} ${tensB} = ${a - tensB}, then ${a - tensB} ${MINUS} ${onesB} = ${a - b}.`,
				`Віднімаємо спершу десятки, а потім одиниці: ${a} ${MINUS} ${tensB} = ${a - tensB}, далі ${a - tensB} ${MINUS} ${onesB} = ${a - b}.`,
			),
		};
	}),
	early('times-table', 550, 'number', (rng) => {
		const a = rng.int(2, 9);
		const b = rng.int(2, 9);
		return {
			text: bi(`Calculate ${a} × ${b}.`, `Обчисліть ${a} · ${b}.`),
			answer: a * b,
			solution: bi(`From the multiplication table: ${a} × ${b} = ${a * b}.`, `З таблиці множення: ${a} · ${b} = ${a * b}.`),
		};
	}),
	early('division-table', 600, 'number', (rng) => {
		const a = rng.int(2, 9);
		const b = rng.int(2, 9);
		return {
			text: bi(`Calculate ${a * b} ÷ ${a}.`, `Обчисліть ${a * b} : ${a}.`),
			answer: b,
			solution: bi(`${a} × ${b} = ${a * b}, so ${a * b} ÷ ${a} = ${b}.`, `${a} · ${b} = ${a * b}, тож ${a * b} : ${a} = ${b}.`),
		};
	}),
	early('add-3-digit', 650, 'number', (rng) => {
		const a = rng.int(120, 880);
		const b = rng.int(110, 999 - a);
		return {
			text: bi(`Calculate ${a} + ${b}.`, `Обчисліть ${a} + ${b}.`),
			answer: a + b,
			solution: bi(
				`Add the hundreds, the tens and the ones, carrying a ten when a place goes over 9: ${a} + ${b} = ${a + b}.`,
				`Додаємо сотні, десятки й одиниці, переносимо десяток, коли розряд перевищує 9: ${a} + ${b} = ${a + b}.`,
			),
		};
	}),
	early('multiply-2-digit', 700, 'number', (rng) => {
		const a = rng.int(12, 49);
		const b = rng.int(2, 9);
		const tens = Math.floor(a / 10) * 10;
		const ones = a % 10;
		return {
			text: bi(`Calculate ${a} × ${b}.`, `Обчисліть ${a} · ${b}.`),
			answer: a * b,
			solution: bi(
				`Split ${a} into ${tens} and ${ones}: ${tens} × ${b} = ${tens * b} and ${ones} × ${b} = ${ones * b}. Together ${a * b}.`,
				`Розкладемо ${a} на ${tens} і ${ones}: ${tens} · ${b} = ${tens * b} і ${ones} · ${b} = ${ones * b}. Разом ${a * b}.`,
			),
		};
	}),
	early('divide-2-digit', 750, 'number', (rng) => {
		const b = rng.int(2, 9);
		const q = rng.int(11, 60);
		return {
			text: bi(`Calculate ${q * b} ÷ ${b}.`, `Обчисліть ${q * b} : ${b}.`),
			answer: q,
			solution: bi(`${q} × ${b} = ${q * b}, so ${q * b} ÷ ${b} = ${q}.`, `${q} · ${b} = ${q * b}, тож ${q * b} : ${b} = ${q}.`),
		};
	}),
	early('order-of-operations', 800, 'number', (rng) => {
		const a = rng.int(2, 15);
		const b = rng.int(2, 12);
		const c = rng.int(2, 9);
		const kind = rng.int(0, 2);
		if (kind === 0) {
			return {
				text: bi(`Calculate ${a} + ${b} × ${c}.`, `Обчисліть ${a} + ${b} · ${c}.`),
				answer: a + b * c,
				solution: bi(`Multiplication comes first: ${b} × ${c} = ${b * c}. Then ${a} + ${b * c} = ${a + b * c}.`, `Спершу множення: ${b} · ${c} = ${b * c}. Потім ${a} + ${b * c} = ${a + b * c}.`),
			};
		}
		if (kind === 1) {
			return {
				text: bi(`Calculate (${a} + ${b}) × ${c}.`, `Обчисліть (${a} + ${b}) · ${c}.`),
				answer: (a + b) * c,
				solution: bi(`The brackets come first: ${a} + ${b} = ${a + b}. Then ${a + b} × ${c} = ${(a + b) * c}.`, `Спершу дужки: ${a} + ${b} = ${a + b}. Потім ${a + b} · ${c} = ${(a + b) * c}.`),
			};
		}
		const big = a * c + rng.int(1, 9);
		return {
			text: bi(`Calculate ${big} ${MINUS} ${a} × ${c}.`, `Обчисліть ${big} ${MINUS} ${a} · ${c}.`),
			answer: big - a * c,
			solution: bi(`Multiplication comes first: ${a} × ${c} = ${a * c}. Then ${big} ${MINUS} ${a * c} = ${big - a * c}.`, `Спершу множення: ${a} · ${c} = ${a * c}. Потім ${big} ${MINUS} ${a * c} = ${big - a * c}.`),
		};
	}),

	// 1. Natural numbers, divisibility and prime factorization
	t('divisor-count', 1, 'numbers', 2, 'number', (rng) => {
		const [p, q] = rng.shuffle([2, 3, 5, 7]).slice(0, 2);
		const a = rng.int(1, 4);
		const b = rng.int(1, 3);
		const n = p ** a * q ** b;
		const answer = (a + 1) * (b + 1);
		return {
			text: bi(`How many divisors does ${n} have?`, `Скільки дільників має число ${n}?`),
			answer,
			solution: bi(
				`${n} = ${pw(p, a)} · ${pw(q, b)}, so the number of divisors is (${a} + 1)(${b} + 1) = ${answer}.`,
				`${n} = ${pw(p, a)} · ${pw(q, b)}, тож кількість дільників дорівнює (${a} + 1)(${b} + 1) = ${answer}.`,
			),
		};
	}),
	t('gcd', 1, 'numbers', 1, 'number', (rng) => {
		const g = rng.int(2, 12);
		const [m, n] = rng.pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 7], [2, 7], [5, 7]]);
		return {
			text: bi(`Find the greatest common divisor of ${g * m} and ${g * n}.`, `Знайдіть найбільший спільний дільник чисел ${g * m} і ${g * n}.`),
			answer: g,
			solution: bi(
				`${g * m} = ${g} · ${m} and ${g * n} = ${g} · ${n}. The numbers ${m} and ${n} have no common divisor greater than 1, so the GCD is ${g}.`,
				`${g * m} = ${g} · ${m}, ${g * n} = ${g} · ${n}. Числа ${m} і ${n} не мають спільних дільників, більших за 1, тож НСД дорівнює ${g}.`,
			),
		};
	}),
	t('lcm', 1, 'numbers', 2, 'number', (rng) => {
		const g = rng.int(2, 9);
		const [m, n] = rng.pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 7], [2, 7]]);
		const answer = lcm(g * m, g * n);
		return {
			text: bi(`Find the least common multiple of ${g * m} and ${g * n}.`, `Знайдіть найменше спільне кратне чисел ${g * m} і ${g * n}.`),
			answer,
			solution: bi(
				`${g * m} = ${g} · ${m} and ${g * n} = ${g} · ${n}, with ${m} and ${n} having no common divisor. LCM = ${g} · ${m} · ${n} = ${answer}.`,
				`${g * m} = ${g} · ${m}, ${g * n} = ${g} · ${n}, а ${m} і ${n} не мають спільних дільників. НСК = ${g} · ${m} · ${n} = ${answer}.`,
			),
		};
	}),

	// 2. Fractions, decimals and percentages
	t('percent-of', 2, 'numbers', 1, 'number', (rng) => {
		const base = 20 * rng.int(1, 20);
		const p = rng.pick([5, 10, 15, 20, 25, 30, 40, 60, 75]);
		const answer = (base * p) / 100;
		return {
			text: bi(`Find ${p}% of ${base}.`, `Знайдіть ${p}% від числа ${base}.`),
			answer,
			solution: bi(`${base} · ${p} / 100 = ${answer}.`, `${base} · ${p} / 100 = ${answer}.`),
		};
	}),
	t('percent-change', 2, 'numbers', 2, 'number', (rng) => {
		const price = 20 * rng.int(2, 15);
		const up = rng.pick([10, 20, 30, 40, 50]);
		const down = rng.pick([10, 20, 25, 50]);
		const answer = round((price * (100 + up) * (100 - down)) / 10000);
		const mid = round((price * (100 + up)) / 100);
		return {
			text: bi(
				`A jacket costs ${price} dollars. The price goes up by ${up}%, and then the new price goes down by ${down}%. What is the final price in dollars?`,
				`Куртка коштує ${price} грн. Ціна зросла на ${up}%, а потім нова ціна знизилась на ${down}%. Якою стала остаточна ціна, у гривнях?`,
			),
			answer,
			solution: bi(
				`After the increase: ${price} · ${(100 + up) / 100} = ${num(mid)}. After the decrease: ${num(mid)} · ${(100 - down) / 100} = ${num(answer)}.`,
				`Після підвищення: ${price} · ${numUa((100 + up) / 100)} = ${numUa(mid)}. Після зниження: ${numUa(mid)} · ${numUa((100 - down) / 100)} = ${numUa(answer)}.`,
			),
		};
	}),
	t('fraction-sum', 2, 'numbers', 2, 'number', (rng) => {
		const [b, d] = distinct(rng, 2, 2, 9);
		const a = rng.int(1, b - 1);
		const c = rng.int(1, d - 1);
		const top = a * d + c * b;
		const bottom = b * d;
		const answer = top / bottom;
		return {
			text: bi(
				`Calculate ${a}/${b} + ${c}/${d}. Enter a fraction such as 7/12 or a decimal.`,
				`Обчисліть ${a}/${b} + ${c}/${d}. Введіть дріб, наприклад 7/12, або десятковий дріб.`,
			),
			answer,
			solution: bi(
				`Common denominator ${bottom}: ${a * d}/${bottom} + ${c * b}/${bottom} = ${reduced(top, bottom)}.`,
				`Спільний знаменник ${bottom}: ${a * d}/${bottom} + ${c * b}/${bottom} = ${reduced(top, bottom)}.`,
			),
		};
	}),

	// 3. Powers and roots
	t('power-rules', 3, 'numbers', 2, 'number', (rng) => {
		const base = rng.int(2, 5);
		const m = rng.int(3, 7);
		const n = rng.int(2, 6);
		const k = rng.int(1, Math.min(m + n - 1, 8));
		const e = m + n - k;
		return {
			text: bi(
				`Calculate ${base}${sup(m)} · ${base}${sup(n)} / ${base}${sup(k)}.`,
				`Обчисліть ${base}${sup(m)} · ${base}${sup(n)} / ${base}${sup(k)}.`,
			),
			answer: base ** e,
			solution: bi(
				`Add the exponents in the product and subtract in the quotient: ${base}${sup(m)}⁺${sup(n)}⁻${sup(k)} = ${base}${sup(e)} = ${base ** e}.`,
				`Показники у добутку додаємо, у частці віднімаємо: ${base}${sup(m)}⁺${sup(n)}⁻${sup(k)} = ${base}${sup(e)} = ${base ** e}.`,
			),
		};
	}),
	t('square-root', 3, 'numbers', 2, 'number', (rng) => {
		const a = rng.int(1, 3);
		const b = rng.int(1, 2);
		const root = 2 ** a * 3 ** b;
		return {
			text: bi(`Calculate √${root * root}.`, `Обчисліть √${root * root}.`),
			answer: root,
			solution: bi(
				`${root * root} = (${pw(2, a)} · ${pw(3, b)})², so the root is ${pw(2, a)} · ${pw(3, b)} = ${root}.`,
				`${root * root} = (${pw(2, a)} · ${pw(3, b)})², тож корінь дорівнює ${pw(2, a)} · ${pw(3, b)} = ${root}.`,
			),
		};
	}),

	// 4. Algebraic expressions and factoring
	t('difference-of-squares', 4, 'numbers', 2, 'number', (rng) => {
		const c = rng.pick([30, 40, 50, 60, 70, 80, 100]);
		const d = rng.int(1, 9);
		const a = c + d;
		const b = c - d;
		const answer = a * a - b * b;
		return {
			text: bi(`Calculate ${a}² ${MINUS} ${b}² without a calculator.`, `Обчисліть ${a}² ${MINUS} ${b}² без калькулятора.`),
			answer,
			solution: bi(
				`a² ${MINUS} b² = (a ${MINUS} b)(a + b), so ${a}² ${MINUS} ${b}² = ${a - b} · ${a + b} = ${answer}.`,
				`a² ${MINUS} b² = (a ${MINUS} b)(a + b), тож ${a}² ${MINUS} ${b}² = ${a - b} · ${a + b} = ${answer}.`,
			),
		};
	}),
	t('expression-value', 4, 'numbers', 3, 'number', (rng) => {
		const a = rng.int(2, 6);
		const x = rng.int(2, 9);
		const answer = (x + a) ** 2 - (x - a) ** 2;
		return {
			text: bi(
				`Find the value of (x + ${a})² ${MINUS} (x ${MINUS} ${a})² for x = ${x}.`,
				`Знайдіть значення виразу (x + ${a})² ${MINUS} (x ${MINUS} ${a})² при x = ${x}.`,
			),
			answer,
			solution: bi(
				`Simplify first: (x + ${a})² ${MINUS} (x ${MINUS} ${a})² = 4 · ${a} · x = ${4 * a}x. For x = ${x} this is ${answer}.`,
				`Спростимо: (x + ${a})² ${MINUS} (x ${MINUS} ${a})² = 4 · ${a} · x = ${4 * a}x. При x = ${x} маємо ${answer}.`,
			),
		};
	}),

	// 5. Linear and quadratic equations
	t('linear-equation', 5, 'equations', 1, 'number', (rng) => {
		let [a, c] = distinct(rng, 2, 1, 9);
		if (a === c) c = a + 1;
		const x = rng.int(-8, 9);
		const b = rng.int(-9, 9);
		const d = a * x + b - c * x;
		const left = poly([[a, 1], [b, 0]]);
		const right = poly([[c, 1], [d, 0]]);
		return {
			text: bi(`Solve the equation ${left} = ${right}.`, `Розв'яжіть рівняння ${left} = ${right}.`),
			answer: x,
			solution: bi(
				`Move the terms: ${a - c}x = ${d - b}, so x = ${signed(x)}.`,
				`Перенесемо доданки: ${a - c}x = ${d - b}, тож x = ${signed(x)}.`,
			),
		};
	}),
	t('quadratic-roots', 5, 'equations', 2, 'roots', (rng) => {
		const [p, q] = distinct(rng, 2, -7, 7);
		const equation = `${poly([[1, 2], [-(p + q), 1], [p * q, 0]])} = 0`;
		const [low, high] = p < q ? [p, q] : [q, p];
		return {
			text: bi(`Solve ${equation}. Enter every root, separated by semicolons.`, `Розв'яжіть ${equation}. Введіть усі корені через крапку з комою.`),
			answer: [low, high],
			solution: bi(
				`By Vieta's formulas the roots add up to ${signed(p + q)} and multiply to ${signed(p * q)}: x = ${signed(low)} and x = ${signed(high)}.`,
				`За теоремою Вієта сума коренів дорівнює ${signed(p + q)}, добуток ${signed(p * q)}: x = ${signed(low)} і x = ${signed(high)}.`,
			),
		};
	}),
	t('discriminant', 5, 'equations', 3, 'number', (rng) => {
		const a = rng.int(1, 4);
		const b = rng.int(-9, 9);
		const c = rng.int(-6, 6);
		const answer = b * b - 4 * a * c;
		return {
			text: bi(
				`Find the discriminant of ${poly([[a, 2], [b, 1], [c, 0]])} = 0.`,
				`Знайдіть дискримінант рівняння ${poly([[a, 2], [b, 1], [c, 0]])} = 0.`,
			),
			answer,
			solution: bi(
				`D = b² ${MINUS} 4ac = ${b < 0 ? `(${signed(b)})` : b}² ${MINUS} 4 · ${a} · ${c < 0 ? `(${signed(c)})` : c} = ${signed(answer)}.`,
				`D = b² ${MINUS} 4ac = ${b < 0 ? `(${signed(b)})` : b}² ${MINUS} 4 · ${a} · ${c < 0 ? `(${signed(c)})` : c} = ${signed(answer)}.`,
			),
		};
	}),

	// 6. Systems of equations
	t('linear-system', 6, 'equations', 2, 'number', (rng) => {
		let x = rng.int(-5, 9);
		const y = rng.int(-5, 9);
		if (x === y) x += 1;
		const answer = x * y;
		return {
			text: bi(
				`Solve the system x + y = ${signed(x + y)}, x ${MINUS} y = ${signed(x - y)}. Find x · y.`,
				`Розв'яжіть систему x + y = ${signed(x + y)}, x ${MINUS} y = ${signed(x - y)}. Знайдіть x · y.`,
			),
			answer,
			solution: bi(
				`Adding the equations: 2x = ${signed(2 * x)}, x = ${signed(x)}. Then y = ${signed(x + y)} ${MINUS} ${x < 0 ? `(${signed(x)})` : x} = ${signed(y)}. So x · y = ${signed(answer)}.`,
				`Додамо рівняння: 2x = ${signed(2 * x)}, x = ${signed(x)}. Тоді y = ${signed(x + y)} ${MINUS} ${x < 0 ? `(${signed(x)})` : x} = ${signed(y)}. Отже, x · y = ${signed(answer)}.`,
			),
		};
	}),

	// 7. Inequalities and the interval method
	t('integer-solutions', 7, 'equations', 2, 'number', (rng) => {
		const p = rng.int(-6, 3);
		const q = p + rng.int(3, 8);
		const answer = q - p - 1;
		return {
			text: bi(
				`How many integers x satisfy ${factor(p)}${factor(q)} < 0?`,
				`Скільки цілих чисел x задовольняють нерівність ${factor(p)}${factor(q)} < 0?`,
			),
			answer,
			solution: bi(
				`The product is negative between the roots, for ${signed(p)} < x < ${signed(q)}. The integers are ${signed(p + 1)} to ${signed(q - 1)}: ${answer} of them.`,
				`Добуток від'ємний між коренями, при ${signed(p)} < x < ${signed(q)}. Цілі числа від ${signed(p + 1)} до ${signed(q - 1)}: їх ${answer}.`,
			),
		};
	}),
	t('interval-choice', 7, 'equations', 3, 'choice', (rng) => {
		const [p, q] = (() => {
			const [x, y] = distinct(rng, 2, -6, 7);
			return x < y ? [x, y] : [y, x];
		})();
		const greater = rng.pick([true, false]);
		const ok = greater ? `(${MINUS}∞; ${signed(p)}) ∪ (${signed(q)}; +∞)` : `(${signed(p)}; ${signed(q)})`;
		const { options, answer } = choices(rng, ok, [
			greater ? `(${signed(p)}; ${signed(q)})` : `(${MINUS}∞; ${signed(p)}) ∪ (${signed(q)}; +∞)`,
			greater ? `[${signed(p)}; ${signed(q)}]` : `(${MINUS}∞; ${signed(p)}] ∪ [${signed(q)}; +∞)`,
			`(${signed(q)}; +∞)`,
		]);
		const sign = greater ? '>' : '<';
		return {
			text: bi(`Solve the inequality ${factor(p)}${factor(q)} ${sign} 0.`, `Розв'яжіть нерівність ${factor(p)}${factor(q)} ${sign} 0.`),
			options,
			answer,
			solution: bi(
				`The roots ${signed(p)} and ${signed(q)} split the line into three intervals. The product is ${greater ? 'positive outside the roots' : 'negative between the roots'}: ${ok}.`,
				`Корені ${signed(p)} і ${signed(q)} ділять пряму на три проміжки. Добуток ${greater ? 'додатний поза коренями' : "від'ємний між коренями"}: ${ok}.`,
			),
		};
	}),

	// 8. Word problems
	t('work-together', 8, 'equations', 2, 'number', (rng) => {
		const [a, b] = rng.pick([[3, 6], [4, 12], [6, 12], [10, 15], [12, 24], [20, 30], [6, 3], [12, 4]]);
		const answer = (a * b) / (a + b);
		return {
			text: bi(
				`One worker can do a job in ${a} days, and another in ${b} days. In how many days will they finish it working together?`,
				`Один робітник може виконати роботу за ${a} дн., а інший за ${b} дн. За скільки днів вони виконають її разом?`,
			),
			answer,
			solution: bi(
				`In one day they do 1/${a} + 1/${b} = ${a + b}/${a * b} of the job, so the job takes ${a * b}/${a + b} = ${answer} days.`,
				`За один день вони виконують 1/${a} + 1/${b} = ${a + b}/${a * b} роботи, тож уся робота триватиме ${a * b}/${a + b} = ${answer} дн.`,
			),
		};
	}),
	t('meeting-time', 8, 'equations', 1, 'number', (rng) => {
		const v1 = 5 * rng.int(8, 16);
		const v2 = 5 * rng.int(8, 16);
		const hours = rng.int(2, 6);
		const distance = (v1 + v2) * hours;
		return {
			text: bi(
				`Two cars leave towns ${distance} km apart at the same time and drive towards each other at ${v1} km/h and ${v2} km/h. After how many hours do they meet?`,
				`Два автомобілі виїжджають одночасно назустріч один одному з міст, відстань між якими ${distance} км, зі швидкостями ${v1} км/год і ${v2} км/год. Через скільки годин вони зустрінуться?`,
			),
			answer: hours,
			solution: bi(
				`They close the gap at ${v1} + ${v2} = ${v1 + v2} km/h, so t = ${distance} / ${v1 + v2} = ${hours} hours.`,
				`Відстань скорочується зі швидкістю ${v1} + ${v2} = ${v1 + v2} км/год, тож t = ${distance} / ${v1 + v2} = ${hours} год.`,
			),
		};
	}),

	// 9. Functions: domain, range and graphs
	t('domain', 9, 'functions', 2, 'choice', (rng) => {
		const a = rng.int(1, 6) * rng.pick([1, -1]);
		const kind = rng.pick(['root', 'rootReverse', 'fraction'] as const);
		const s = signed(a);
		if (kind === 'fraction') {
			const { options, answer } = choices(rng, `x ≠ ${s}`, [`x > ${s}`, `x ≥ ${s}`, `x ≠ ${signed(-a)}`]);
			return {
				text: bi(`Find the domain of f(x) = 1 / ${factor(a)}.`, `Знайдіть область визначення функції f(x) = 1 / ${factor(a)}.`),
				options,
				answer,
				solution: bi(`The denominator must not be 0, so x ≠ ${s}.`, `Знаменник не може дорівнювати 0, тож x ≠ ${s}.`),
			};
		}
		const ok = kind === 'root' ? `[${s}; +∞)` : `(${MINUS}∞; ${s}]`;
		const { options, answer } = choices(rng, ok, [
			kind === 'root' ? `(${s}; +∞)` : `(${MINUS}∞; ${s})`,
			kind === 'root' ? `(${MINUS}∞; ${s}]` : `[${s}; +∞)`,
			`(${MINUS}∞; +∞)`,
		]);
		const inside = kind === 'root' ? `x ${MINUS} ${a < 0 ? `(${s})` : a}` : `${a} ${MINUS} x`;
		const text = kind === 'root' ? `√${factor(a)}` : `√(${a} ${MINUS} x)`;
		return {
			text: bi(`Find the domain of f(x) = ${text}.`, `Знайдіть область визначення функції f(x) = ${text}.`),
			options,
			answer,
			solution: bi(`The expression under the root must be at least 0: ${inside} ≥ 0, so x is in ${ok}.`, `Підкореневий вираз має бути невід'ємним: ${inside} ≥ 0, тож x належить ${ok}.`),
		};
	}),
	t('function-value', 9, 'functions', 1, 'number', (rng) => {
		const a = rng.int(1, 4);
		const b = rng.int(-5, 5);
		const c = rng.int(-6, 6);
		const x = rng.int(-3, 4);
		const answer = a * x * x + b * x + c;
		const f = poly([[a, 2], [b, 1], [c, 0]]);
		return {
			text: bi(`Given f(x) = ${f}, find f(${signed(x)}).`, `Дано f(x) = ${f}. Знайдіть f(${signed(x)}).`),
			answer,
			solution: bi(
				`f(${signed(x)}) = ${a} · ${x * x} + ${b < 0 ? `(${signed(b)})` : b} · ${x < 0 ? `(${signed(x)})` : x} + ${c < 0 ? `(${signed(c)})` : c} = ${signed(answer)}.`,
				`f(${signed(x)}) = ${a} · ${x * x} + ${b < 0 ? `(${signed(b)})` : b} · ${x < 0 ? `(${signed(x)})` : x} + ${c < 0 ? `(${signed(c)})` : c} = ${signed(answer)}.`,
			),
		};
	}),

	// 10. Linear and quadratic functions
	t('line-slope', 10, 'functions', 1, 'number', (rng) => {
		let m = rng.int(-4, 4);
		if (m === 0) m = 3;
		const [x1, x2] = distinct(rng, 2, -5, 6);
		const y1 = rng.int(-6, 6);
		const y2 = y1 + m * (x2 - x1);
		return {
			text: bi(
				`Find the slope of the line through A(${signed(x1)}; ${signed(y1)}) and B(${signed(x2)}; ${signed(y2)}).`,
				`Знайдіть кутовий коефіцієнт прямої, що проходить через точки A(${signed(x1)}; ${signed(y1)}) і B(${signed(x2)}; ${signed(y2)}).`,
			),
			answer: m,
			solution: bi(
				`k = (y₂ ${MINUS} y₁) / (x₂ ${MINUS} x₁) = (${signed(y2 - y1)}) / (${signed(x2 - x1)}) = ${signed(m)}.`,
				`k = (y₂ ${MINUS} y₁) / (x₂ ${MINUS} x₁) = (${signed(y2 - y1)}) / (${signed(x2 - x1)}) = ${signed(m)}.`,
			),
		};
	}),
	t('parabola-minimum', 10, 'functions', 3, 'number', (rng) => {
		const a = rng.int(1, 3);
		const h = rng.int(-4, 5);
		const c = rng.int(-9, 9);
		const b = -2 * a * h;
		const answer = c - a * h * h;
		return {
			text: bi(
				`Find the smallest value of y = ${poly([[a, 2], [b, 1], [c, 0]])}.`,
				`Знайдіть найменше значення функції y = ${poly([[a, 2], [b, 1], [c, 0]])}.`,
			),
			answer,
			solution: bi(
				`The vertex is at x = ${MINUS}b / (2a) = ${signed(h)}. The smallest value is y(${signed(h)}) = ${signed(answer)}.`,
				`Вершина параболи має абсцису x = ${MINUS}b / (2a) = ${signed(h)}. Найменше значення y(${signed(h)}) = ${signed(answer)}.`,
			),
		};
	}),

	// 11. Exponential and logarithmic functions
	t('exponential-equation', 11, 'functions', 2, 'number', (rng) => {
		const base = rng.pick([2, 3, 5]);
		const k = rng.int(2, base === 2 ? 7 : 4);
		const a = rng.int(1, 4);
		return {
			text: bi(`Solve ${base}^(x + ${a}) = ${base ** k}.`, `Розв'яжіть рівняння ${base}^(x + ${a}) = ${base ** k}.`),
			answer: k - a,
			solution: bi(
				`${base ** k} = ${base}${sup(k)}, so x + ${a} = ${k} and x = ${signed(k - a)}.`,
				`${base ** k} = ${base}${sup(k)}, тож x + ${a} = ${k} і x = ${signed(k - a)}.`,
			),
		};
	}),
	t('logarithm-sum', 11, 'functions', 3, 'number', (rng) => {
		const base = rng.pick([2, 3, 5, 6]);
		const e = base === 6 ? 2 : rng.int(2, 3);
		const total = base ** e;
		const divisors = Array.from({ length: total - 3 }, (_, i) => i + 2).filter((d) => total % d === 0 && d <= total / 2);
		const x = rng.pick(divisors);
		const y = total / x;
		return {
			text: bi(`Calculate log${sub(base)} ${x} + log${sub(base)} ${y}.`, `Обчисліть log${sub(base)} ${x} + log${sub(base)} ${y}.`),
			answer: e,
			solution: bi(
				`log${sub(base)} ${x} + log${sub(base)} ${y} = log${sub(base)} (${x} · ${y}) = log${sub(base)} ${total} = ${e}, because ${base}${sup(e)} = ${total}.`,
				`log${sub(base)} ${x} + log${sub(base)} ${y} = log${sub(base)} (${x} · ${y}) = log${sub(base)} ${total} = ${e}, адже ${base}${sup(e)} = ${total}.`,
			),
		};
	}),

	// 12. Arithmetic progression
	t('ap-term', 12, 'sequences', 1, 'number', (rng) => {
		const a1 = rng.int(-10, 12);
		let d = rng.int(-5, 6);
		if (d === 0) d = 2;
		const n = rng.int(8, 25);
		const answer = a1 + (n - 1) * d;
		return {
			text: bi(
				`In an arithmetic progression a${sub(1)} = ${signed(a1)} and d = ${signed(d)}. Find a${sub(n)}.`,
				`В арифметичній прогресії a${sub(1)} = ${signed(a1)}, d = ${signed(d)}. Знайдіть a${sub(n)}.`,
			),
			answer,
			solution: bi(
				`a${sub(n)} = a${sub(1)} + (n ${MINUS} 1)d = ${signed(a1)} + ${n - 1} · ${d < 0 ? `(${signed(d)})` : d} = ${signed(answer)}.`,
				`a${sub(n)} = a${sub(1)} + (n ${MINUS} 1)d = ${signed(a1)} + ${n - 1} · ${d < 0 ? `(${signed(d)})` : d} = ${signed(answer)}.`,
			),
		};
	}),
	t('ap-sum', 12, 'sequences', 2, 'number', (rng) => {
		const a1 = rng.int(-5, 10);
		let d = rng.int(-3, 5);
		if (d === 0) d = 3;
		const n = rng.int(6, 20);
		const answer = (n * (2 * a1 + (n - 1) * d)) / 2;
		return {
			text: bi(
				`Find the sum of the first ${n} terms of the arithmetic progression with a${sub(1)} = ${signed(a1)} and d = ${signed(d)}.`,
				`Знайдіть суму перших ${n} членів арифметичної прогресії, у якої a${sub(1)} = ${signed(a1)}, d = ${signed(d)}.`,
			),
			answer,
			solution: bi(
				`S${sub(n)} = n(2a${sub(1)} + (n ${MINUS} 1)d) / 2 = ${n} · (${signed(2 * a1)} + ${n - 1} · ${d < 0 ? `(${signed(d)})` : d}) / 2 = ${signed(answer)}.`,
				`S${sub(n)} = n(2a${sub(1)} + (n ${MINUS} 1)d) / 2 = ${n} · (${signed(2 * a1)} + ${n - 1} · ${d < 0 ? `(${signed(d)})` : d}) / 2 = ${signed(answer)}.`,
			),
		};
	}),

	// 13. Geometric progression
	t('gp-term', 13, 'sequences', 1, 'number', (rng) => {
		const b1 = rng.int(1, 5);
		const q = rng.pick([2, 3, -2]);
		const n = rng.int(4, 7);
		const answer = b1 * q ** (n - 1);
		return {
			text: bi(
				`In a geometric progression b${sub(1)} = ${b1} and q = ${signed(q)}. Find b${sub(n)}.`,
				`У геометричній прогресії b${sub(1)} = ${b1}, q = ${signed(q)}. Знайдіть b${sub(n)}.`,
			),
			answer,
			solution: bi(
				`b${sub(n)} = b${sub(1)} · q${sup(n - 1)} = ${b1} · ${q < 0 ? `(${signed(q)})` : q}${sup(n - 1)} = ${signed(answer)}.`,
				`b${sub(n)} = b${sub(1)} · q${sup(n - 1)} = ${b1} · ${q < 0 ? `(${signed(q)})` : q}${sup(n - 1)} = ${signed(answer)}.`,
			),
		};
	}),
	t('gp-sum', 13, 'sequences', 2, 'number', (rng) => {
		const b1 = rng.int(1, 4);
		const q = rng.pick([2, 3]);
		const n = rng.int(3, 6);
		const answer = (b1 * (q ** n - 1)) / (q - 1);
		return {
			text: bi(
				`Find the sum of the first ${n} terms of the geometric progression with b${sub(1)} = ${b1} and q = ${q}.`,
				`Знайдіть суму перших ${n} членів геометричної прогресії, у якої b${sub(1)} = ${b1}, q = ${q}.`,
			),
			answer,
			solution: bi(
				`S${sub(n)} = b${sub(1)}(q${sup(n)} ${MINUS} 1) / (q ${MINUS} 1) = ${b1} · (${q ** n} ${MINUS} 1) / ${q - 1} = ${answer}.`,
				`S${sub(n)} = b${sub(1)}(q${sup(n)} ${MINUS} 1) / (q ${MINUS} 1) = ${b1} · (${q ** n} ${MINUS} 1) / ${q - 1} = ${answer}.`,
			),
		};
	}),

	// 14. Sine, cosine and tangent
	t('trig-table', 14, 'trigonometry', 2, 'number', (rng) => {
		const table: { name: string; value: number }[] = [
			{ name: 'sin 30°', value: 0.5 },
			{ name: 'cos 60°', value: 0.5 },
			{ name: 'sin 90°', value: 1 },
			{ name: 'cos 0°', value: 1 },
			{ name: 'tan 45°', value: 1 },
			{ name: 'cos 90°', value: 0 },
			{ name: 'sin 0°', value: 0 },
		];
		const picks = rng.shuffle(table).slice(0, 3);
		const coefs = picks.map((_, i) => (i === 0 ? rng.int(1, 3) : rng.int(1, 3) * rng.pick([1, -1])));
		const answer = picks.reduce((sum, item, i) => sum + coefs[i] * item.value, 0);
		const expression = picks
			.map((item, i) => {
				const c = coefs[i];
				const body = `${Math.abs(c) === 1 ? '' : `${Math.abs(c)} · `}${item.name}`;
				return i === 0 ? (c < 0 ? `${MINUS}${body}` : body) : ` ${c < 0 ? MINUS : '+'} ${body}`;
			})
			.join('');
		const values = picks.map((item, i) => `${item.name} = ${numUa(item.value)}`).join(', ');
		return {
			text: bi(`Calculate ${expression}.`, `Обчисліть ${expression}.`),
			answer,
			solution: bi(
				`Use the table values: ${picks.map((item) => `${item.name} = ${num(item.value)}`).join(', ')}. The result is ${num(answer)}.`,
				`Скористаємося таблицею: ${values}. Отримуємо ${numUa(answer)}.`,
			),
		};
	}),

	// 15. Trigonometric identities and equations
	t('trig-from-identity', 15, 'trigonometry', 2, 'number', (rng) => {
		const [a, b, c] = rng.pick(TRIPLES.slice(0, 5));
		const given = rng.pick(['sin', 'cos'] as const);
		const [known, other] = given === 'sin' ? [a, b] : [b, a];
		const ask = given === 'sin' ? 'cos' : 'sin';
		return {
			text: bi(
				`${given} α = ${known}/${c}, and α is an acute angle. Find ${ask} α. Enter a fraction or a decimal.`,
				`${given} α = ${known}/${c}, α гострий кут. Знайдіть ${ask} α. Введіть дріб або десятковий дріб.`,
			),
			answer: other / c,
			solution: bi(
				`sin²α + cos²α = 1, so ${ask}²α = 1 ${MINUS} (${known}/${c})² = ${other * other}/${c * c}. For an acute angle ${ask} α = ${other}/${c}.`,
				`sin²α + cos²α = 1, тож ${ask}²α = 1 ${MINUS} (${known}/${c})² = ${other * other}/${c * c}. Для гострого кута ${ask} α = ${other}/${c}.`,
			),
		};
	}),
	t('trig-equation-count', 15, 'trigonometry', 3, 'number', (rng) => {
		const cases: { eq: string; count: number; why: [string, string] }[] = [
			{ eq: 'sin x = 1/2', count: 2, why: ['x = 30° and x = 150°', 'x = 30° і x = 150°'] },
			{ eq: 'sin x = 1', count: 1, why: ['only x = 90°', 'лише x = 90°'] },
			{ eq: 'sin x = −1', count: 1, why: ['only x = 270°', 'лише x = 270°'] },
			{ eq: 'cos x = 1/2', count: 2, why: ['x = 60° and x = 300°', 'x = 60° і x = 300°'] },
			{ eq: 'cos x = −1', count: 1, why: ['only x = 180°', 'лише x = 180°'] },
			{ eq: 'cos x = 0', count: 2, why: ['x = 90° and x = 270°', 'x = 90° і x = 270°'] },
			{ eq: 'tan x = 1', count: 2, why: ['x = 45° and x = 225°', 'x = 45° і x = 225°'] },
		];
		const pick = rng.pick(cases);
		return {
			text: bi(`How many solutions does ${pick.eq} have on the interval [0°; 360°)?`, `Скільки розв'язків має рівняння ${pick.eq} на проміжку [0°; 360°)?`),
			answer: pick.count,
			solution: bi(`The solutions are ${pick.why[0]}, so ${pick.count}.`, `Розв'язки: ${pick.why[1]}, тобто ${pick.count}.`),
		};
	}),

	// 16. The derivative
	t('derivative-value', 16, 'calculus', 2, 'number', (rng) => {
		const a = rng.int(1, 3);
		const b = rng.int(-4, 4);
		const c = rng.int(-6, 6);
		const d = rng.int(-5, 5);
		const x = rng.int(-2, 3);
		const answer = 3 * a * x * x + 2 * b * x + c;
		const f = poly([[a, 3], [b, 2], [c, 1], [d, 0]]);
		const derivative = poly([[3 * a, 2], [2 * b, 1], [c, 0]]);
		return {
			text: bi(`Find f′(${signed(x)}) if f(x) = ${f}.`, `Знайдіть f′(${signed(x)}), якщо f(x) = ${f}.`),
			answer,
			solution: bi(`f′(x) = ${derivative}, so f′(${signed(x)}) = ${signed(answer)}.`, `f′(x) = ${derivative}, тож f′(${signed(x)}) = ${signed(answer)}.`),
		};
	}),
	t('horizontal-tangent', 16, 'calculus', 3, 'number', (rng) => {
		const h = rng.int(-5, 6);
		const c = rng.int(-6, 8);
		const f = poly([[1, 2], [-2 * h, 1], [c, 0]]);
		return {
			text: bi(`At which x is the tangent to y = ${f} horizontal?`, `У якій точці x дотична до графіка функції y = ${f} горизонтальна?`),
			answer: h,
			solution: bi(
				`The tangent is horizontal where y′ = 0. y′ = ${poly([[2, 1], [-2 * h, 0]])} = 0 gives x = ${signed(h)}.`,
				`Дотична горизонтальна там, де y′ = 0. З y′ = ${poly([[2, 1], [-2 * h, 0]])} = 0 маємо x = ${signed(h)}.`,
			),
		};
	}),

	// 17. The integral and area
	t('definite-integral', 17, 'calculus', 3, 'number', (rng) => {
		const t3 = rng.int(1, 3);
		const s = rng.int(1, 4);
		const r = rng.int(0, 4);
		const m = rng.int(0, 2);
		const n = m + rng.int(1, 3);
		const answer = t3 * (n ** 3 - m ** 3) + s * (n ** 2 - m ** 2) + r * (n - m);
		const f = poly([[3 * t3, 2], [2 * s, 1], [r, 0]]);
		const F = poly([[t3, 3], [s, 2], [r, 1]]);
		return {
			text: bi(
				`Calculate the integral of ${f} from x = ${m} to x = ${n}.`,
				`Обчисліть інтеграл від ${f} у межах від x = ${m} до x = ${n}.`,
			),
			answer,
			solution: bi(
				`An antiderivative is F(x) = ${F}. Then F(${n}) ${MINUS} F(${m}) = ${t3 * n ** 3 + s * n * n + r * n} ${MINUS} ${t3 * m ** 3 + s * m * m + r * m} = ${answer}.`,
				`Первісна: F(x) = ${F}. Тоді F(${n}) ${MINUS} F(${m}) = ${t3 * n ** 3 + s * n * n + r * n} ${MINUS} ${t3 * m ** 3 + s * m * m + r * m} = ${answer}.`,
			),
		};
	}),
	t('area-under-line', 17, 'calculus', 2, 'number', (rng) => {
		const k = 2 * rng.int(1, 4);
		const b = rng.int(2, 7);
		const answer = (k * b * b) / 2;
		return {
			text: bi(
				`Find the area of the region bounded by y = ${k}x, the x-axis and the line x = ${b}.`,
				`Знайдіть площу фігури, обмеженої графіком y = ${k}x, віссю абсцис і прямою x = ${b}.`,
			),
			answer,
			solution: bi(
				`The area is the integral of ${k}x from 0 to ${b}: ${k / 2}x² evaluated from 0 to ${b} = ${k / 2} · ${b * b} = ${answer}. It is also a triangle with legs ${b} and ${k * b}.`,
				`Площа дорівнює інтегралу від ${k}x у межах від 0 до ${b}: ${k / 2}x² від 0 до ${b} = ${k / 2} · ${b * b} = ${answer}. Це також трикутник з катетами ${b} і ${k * b}.`,
			),
		};
	}),

	// 18. Triangles
	t('pythagoras', 18, 'planimetry', 1, 'number', (rng) => {
		const [a, b, c] = rng.pick(TRIPLES);
		const scale = rng.pick([1, 1, 2]);
		const [x, y, z] = [a * scale, b * scale, c * scale];
		const hypotenuse = rng.pick([true, false]);
		if (hypotenuse) {
			return {
				text: bi(`The legs of a right triangle are ${x} and ${y}. Find the hypotenuse.`, `Катети прямокутного трикутника дорівнюють ${x} і ${y}. Знайдіть гіпотенузу.`),
				answer: z,
				solution: bi(`c² = ${x}² + ${y}² = ${x * x + y * y}, so c = ${z}.`, `c² = ${x}² + ${y}² = ${x * x + y * y}, тож c = ${z}.`),
			};
		}
		return {
			text: bi(
				`The hypotenuse of a right triangle is ${z} and one leg is ${x}. Find the other leg.`,
				`Гіпотенуза прямокутного трикутника дорівнює ${z}, а один з катетів ${x}. Знайдіть другий катет.`,
			),
			answer: y,
			solution: bi(`b² = ${z}² ${MINUS} ${x}² = ${y * y}, so b = ${y}.`, `b² = ${z}² ${MINUS} ${x}² = ${y * y}, тож b = ${y}.`),
		};
	}),
	t('angle-ratio', 18, 'planimetry', 2, 'number', (rng) => {
		const [r1, r2, r3] = rng.shuffle(rng.pick([[1, 2, 3], [2, 3, 4], [1, 1, 2], [2, 3, 5], [3, 4, 5], [1, 4, 7], [2, 5, 11]]));
		const part = 180 / (r1 + r2 + r3);
		const largest = rng.pick([true, false]);
		const pick = largest ? Math.max(r1, r2, r3) : Math.min(r1, r2, r3);
		const answer = pick * part;
		return {
			text: bi(
				`The angles of a triangle are in the ratio ${r1} : ${r2} : ${r3}. Find the ${largest ? 'largest' : 'smallest'} angle in degrees.`,
				`Кути трикутника відносяться як ${r1} : ${r2} : ${r3}. Знайдіть ${largest ? 'найбільший' : 'найменший'} кут у градусах.`,
			),
			answer,
			solution: bi(
				`The angles add up to 180°, so one part is 180 / ${r1 + r2 + r3} = ${num(part)}°. The ${largest ? 'largest' : 'smallest'} angle is ${pick} · ${num(part)} = ${num(answer)}°.`,
				`Сума кутів дорівнює 180°, тож одна частина становить 180 / ${r1 + r2 + r3} = ${numUa(part)}°. ${largest ? 'Найбільший' : 'Найменший'} кут: ${pick} · ${numUa(part)} = ${numUa(answer)}°.`,
			),
		};
	}),

	// 19. Circles
	t('inscribed-angle', 19, 'planimetry', 1, 'number', (rng) => {
		const central = 2 * rng.int(20, 80);
		return {
			text: bi(
				`A central angle of a circle is ${central}°. Find the inscribed angle that subtends the same arc.`,
				`Центральний кут кола дорівнює ${central}°. Знайдіть вписаний кут, що спирається на ту саму дугу.`,
			),
			answer: central / 2,
			solution: bi(`An inscribed angle is half of the central angle on the same arc: ${central}° / 2 = ${central / 2}°.`, `Вписаний кут удвічі менший за центральний, що спирається на ту саму дугу: ${central}° / 2 = ${central / 2}°.`),
		};
	}),
	t('tangent-length', 19, 'planimetry', 2, 'number', (rng) => {
		const [leg1, leg2, hyp] = rng.pick(TRIPLES.slice(0, 5));
		const [r, tangent] = rng.pick([[leg1, leg2], [leg2, leg1]]);
		return {
			text: bi(
				`A point is ${hyp} cm from the center of a circle of radius ${r} cm. Find the length of the tangent drawn from the point to the circle.`,
				`Точка розташована на відстані ${hyp} см від центра кола радіуса ${r} см. Знайдіть довжину дотичної, проведеної з цієї точки до кола.`,
			),
			answer: tangent,
			solution: bi(
				`The tangent is perpendicular to the radius at the touching point, so tangent² = ${hyp}² ${MINUS} ${r}² = ${tangent * tangent}, and the tangent is ${tangent} cm.`,
				`Дотична перпендикулярна до радіуса в точці дотику, тож дотична² = ${hyp}² ${MINUS} ${r}² = ${tangent * tangent}, а дотична дорівнює ${tangent} см.`,
			),
		};
	}),

	// 20. Quadrilaterals and areas
	t('trapezoid-area', 20, 'planimetry', 2, 'number', (rng) => {
		const [a, b] = distinct(rng, 2, 3, 15);
		const h = 2 * rng.int(1, 6);
		const answer = ((a + b) * h) / 2;
		return {
			text: bi(
				`The bases of a trapezoid are ${a} cm and ${b} cm, and its height is ${h} cm. Find its area in cm².`,
				`Основи трапеції дорівнюють ${a} см і ${b} см, висота ${h} см. Знайдіть площу трапеції у см².`,
			),
			answer,
			solution: bi(`S = (a + b) · h / 2 = (${a} + ${b}) · ${h} / 2 = ${answer}.`, `S = (a + b) · h / 2 = (${a} + ${b}) · ${h} / 2 = ${answer}.`),
		};
	}),
	t('rhombus-area', 20, 'planimetry', 1, 'number', (rng) => {
		const d1 = 2 * rng.int(2, 9);
		const d2 = rng.int(3, 14);
		const answer = (d1 * d2) / 2;
		return {
			text: bi(
				`The diagonals of a rhombus are ${d1} cm and ${d2} cm. Find its area in cm².`,
				`Діагоналі ромба дорівнюють ${d1} см і ${d2} см. Знайдіть площу ромба у см².`,
			),
			answer,
			solution: bi(`S = d₁ · d₂ / 2 = ${d1} · ${d2} / 2 = ${answer}.`, `S = d₁ · d₂ / 2 = ${d1} · ${d2} / 2 = ${answer}.`),
		};
	}),

	// 21. Coordinates and vectors on the plane
	t('distance-points', 21, 'planimetry', 2, 'number', (rng) => {
		const [a, b, c] = rng.pick(TRIPLES.slice(0, 5));
		const x1 = rng.int(-5, 5);
		const y1 = rng.int(-5, 5);
		const x2 = x1 + a * rng.pick([1, -1]);
		const y2 = y1 + b * rng.pick([1, -1]);
		return {
			text: bi(
				`Find the distance between A(${signed(x1)}; ${signed(y1)}) and B(${signed(x2)}; ${signed(y2)}).`,
				`Знайдіть відстань між точками A(${signed(x1)}; ${signed(y1)}) і B(${signed(x2)}; ${signed(y2)}).`,
			),
			answer: c,
			solution: bi(
				`d = √((${signed(x2)} ${MINUS} ${x1 < 0 ? `(${signed(x1)})` : x1})² + (${signed(y2)} ${MINUS} ${y1 < 0 ? `(${signed(y1)})` : y1})²) = √(${a * a} + ${b * b}) = ${c}.`,
				`d = √((${signed(x2)} ${MINUS} ${x1 < 0 ? `(${signed(x1)})` : x1})² + (${signed(y2)} ${MINUS} ${y1 < 0 ? `(${signed(y1)})` : y1})²) = √(${a * a} + ${b * b}) = ${c}.`,
			),
		};
	}),
	t('midpoint', 21, 'planimetry', 1, 'number', (rng) => {
		const x1 = rng.int(-8, 8);
		const x2 = x1 + 2 * rng.int(-6, 6);
		const y1 = rng.int(-8, 8);
		const y2 = y1 + 2 * rng.int(-6, 6);
		const coordinate = rng.pick(['x', 'y'] as const);
		const answer = coordinate === 'x' ? (x1 + x2) / 2 : (y1 + y2) / 2;
		return {
			text: bi(
				`Find the ${coordinate}-coordinate of the midpoint of the segment with endpoints A(${signed(x1)}; ${signed(y1)}) and B(${signed(x2)}; ${signed(y2)}).`,
				`Знайдіть ${coordinate === 'x' ? 'абсцису' : 'ординату'} середини відрізка з кінцями A(${signed(x1)}; ${signed(y1)}) і B(${signed(x2)}; ${signed(y2)}).`,
			),
			answer,
			solution: bi(
				`The midpoint's ${coordinate} is the average of the endpoints: (${signed(coordinate === 'x' ? x1 : y1)} + ${coordinate === 'x' ? (x2 < 0 ? `(${signed(x2)})` : x2) : y2 < 0 ? `(${signed(y2)})` : y2}) / 2 = ${signed(answer)}.`,
				`${coordinate === 'x' ? 'Абсциса' : 'Ордината'} середини відрізка дорівнює середньому арифметичному кінців: (${signed(coordinate === 'x' ? x1 : y1)} + ${coordinate === 'x' ? (x2 < 0 ? `(${signed(x2)})` : x2) : y2 < 0 ? `(${signed(y2)})` : y2}) / 2 = ${signed(answer)}.`,
			),
		};
	}),

	// 22. Prisms and pyramids
	t('prism-pyramid-volume', 22, 'stereometry', 2, 'number', (rng) => {
		const kind = rng.pick(['box', 'prism', 'pyramid'] as const);
		if (kind === 'box') {
			const [a, b, c] = [rng.int(2, 9), rng.int(2, 9), rng.int(2, 9)];
			return {
				text: bi(`A rectangular box measures ${a} cm by ${b} cm by ${c} cm. Find its volume in cm³.`, `Прямокутний паралелепіпед має виміри ${a} см, ${b} см і ${c} см. Знайдіть його об'єм у см³.`),
				answer: a * b * c,
				solution: bi(`V = abc = ${a} · ${b} · ${c} = ${a * b * c}.`, `V = abc = ${a} · ${b} · ${c} = ${a * b * c}.`),
			};
		}
		if (kind === 'prism') {
			const a = 2 * rng.int(1, 5);
			const b = rng.int(3, 9);
			const h = rng.int(3, 10);
			return {
				text: bi(
					`The base of a right prism is a right triangle with legs ${a} cm and ${b} cm. The height of the prism is ${h} cm. Find its volume in cm³.`,
					`Основою прямої призми є прямокутний трикутник з катетами ${a} см і ${b} см. Висота призми ${h} см. Знайдіть її об'єм у см³.`,
				),
				answer: (a * b * h) / 2,
				solution: bi(
					`Base area = ${a} · ${b} / 2 = ${(a * b) / 2}. V = base area · height = ${(a * b) / 2} · ${h} = ${(a * b * h) / 2}.`,
					`Площа основи = ${a} · ${b} / 2 = ${(a * b) / 2}. V = S · h = ${(a * b) / 2} · ${h} = ${(a * b * h) / 2}.`,
				),
			};
		}
		const a = rng.int(2, 8);
		const h = 3 * rng.int(1, 4);
		return {
			text: bi(
				`The base of a pyramid is a square with side ${a} cm, and the height of the pyramid is ${h} cm. Find its volume in cm³.`,
				`Основою піраміди є квадрат зі стороною ${a} см, висота піраміди ${h} см. Знайдіть її об'єм у см³.`,
			),
			answer: (a * a * h) / 3,
			solution: bi(`V = S · h / 3 = ${a * a} · ${h} / 3 = ${(a * a * h) / 3}.`, `V = S · h / 3 = ${a * a} · ${h} / 3 = ${(a * a * h) / 3}.`),
		};
	}),

	// 23. Cylinder, cone and sphere
	t('round-solids', 23, 'stereometry', 3, 'number', (rng) => {
		const kind = rng.pick(['cylinder', 'cone', 'sphere'] as const);
		if (kind === 'cylinder') {
			const r = rng.int(2, 6);
			const h = rng.int(2, 9);
			return {
				text: bi(
					`A cylinder has radius ${r} cm and height ${h} cm. Its volume equals kπ cm³. Find k.`,
					`Циліндр має радіус ${r} см і висоту ${h} см. Його об'єм дорівнює kπ см³. Знайдіть k.`,
				),
				answer: r * r * h,
				solution: bi(`V = πr²h = π · ${r * r} · ${h}, so k = ${r * r * h}.`, `V = πr²h = π · ${r * r} · ${h}, тож k = ${r * r * h}.`),
			};
		}
		if (kind === 'cone') {
			const r = 3 * rng.int(1, 3);
			const h = rng.int(2, 8);
			return {
				text: bi(
					`A cone has radius ${r} cm and height ${h} cm. Its volume equals kπ cm³. Find k.`,
					`Конус має радіус ${r} см і висоту ${h} см. Його об'єм дорівнює kπ см³. Знайдіть k.`,
				),
				answer: (r * r * h) / 3,
				solution: bi(`V = πr²h / 3 = π · ${r * r} · ${h} / 3, so k = ${(r * r * h) / 3}.`, `V = πr²h / 3 = π · ${r * r} · ${h} / 3, тож k = ${(r * r * h) / 3}.`),
			};
		}
		const r = 3 * rng.int(1, 2);
		return {
			text: bi(`A sphere has radius ${r} cm. Its volume equals kπ cm³. Find k.`, `Куля має радіус ${r} см. Її об'єм дорівнює kπ см³. Знайдіть k.`),
			answer: (4 * r ** 3) / 3,
			solution: bi(`V = 4πr³ / 3 = 4π · ${r ** 3} / 3, so k = ${(4 * r ** 3) / 3}.`, `V = 4πr³ / 3 = 4π · ${r ** 3} / 3, тож k = ${(4 * r ** 3) / 3}.`),
		};
	}),

	// 24. Combinatorics
	t('permutations', 24, 'probability', 1, 'number', (rng) => {
		const n = rng.int(4, 8);
		const what = rng.pick([
			['different books', 'in a row on a shelf', 'різних книжок', 'в один ряд на полиці'],
			['friends', 'in a line for a photo', 'друзів', 'в одну шеренгу для фото'],
			['different flags', 'on a row of flagpoles', 'різних прапорів', 'на ряді флагштоків'],
		]);
		return {
			text: bi(`In how many ways can ${n} ${what[0]} be arranged ${what[1]}?`, `Скількома способами можна розставити ${n} ${what[2]} ${what[3]}?`),
			answer: fact(n),
			solution: bi(`P = ${n}! = ${Array.from({ length: n }, (_, i) => n - i).join(' · ')} = ${fact(n)}.`, `P = ${n}! = ${Array.from({ length: n }, (_, i) => n - i).join(' · ')} = ${fact(n)}.`),
		};
	}),
	t('arrangements', 24, 'probability', 2, 'number', (rng) => {
		const n = rng.int(5, 9);
		const k = rng.int(2, 3);
		const answer = fact(n) / fact(n - k);
		return {
			text: bi(
				`A club of ${n} members chooses a president${k === 2 ? ' and a secretary' : ', a secretary and a treasurer'}. In how many ways can the roles be filled?`,
				`У клубі ${n} учасників. Скількома способами можна обрати ${k === 2 ? 'президента й секретаря' : 'президента, секретаря й скарбника'}?`,
			),
			answer,
			solution: bi(
				`The order matters: A = ${n} · ${n - 1}${k === 3 ? ` · ${n - 2}` : ''} = ${answer}.`,
				`Порядок має значення: A = ${n} · ${n - 1}${k === 3 ? ` · ${n - 2}` : ''} = ${answer}.`,
			),
		};
	}),
	t('combinations', 24, 'probability', 2, 'number', (rng) => {
		const n = rng.int(5, 10);
		const k = rng.int(2, 3);
		const answer = fact(n) / (fact(k) * fact(n - k));
		return {
			text: bi(
				`A teacher picks ${k} students out of ${n} for a team. In how many ways can the team be chosen?`,
				`Вчитель добирає команду з ${k} учнів із ${n}. Скількома способами можна обрати команду?`,
			),
			answer,
			solution: bi(
				`Order does not matter: C = ${n}! / (${k}! · ${n - k}!) = ${answer}.`,
				`Порядок не має значення: C = ${n}! / (${k}! · ${n - k}!) = ${answer}.`,
			),
		};
	}),

	// 25. Probability
	t('probability-bag', 25, 'probability', 1, 'number', (rng) => {
		const red = rng.int(1, 8);
		const blue = rng.int(1, 8);
		const green = rng.int(0, 6);
		const total = red + blue + green;
		return {
			text: bi(
				`A bag holds ${red} red, ${blue} blue${green ? ` and ${green} green` : ''} balls. One ball is drawn at random. Find the probability that it is red. Enter a fraction such as 3/8 or a decimal.`,
				`У мішку ${red} червоних, ${blue} синіх${green ? ` і ${green} зелених` : ''} куль. Навмання виймають одну кулю. Знайдіть імовірність того, що вона червона. Введіть дріб, наприклад 3/8, або десятковий дріб.`,
			),
			answer: red / total,
			solution: bi(`P = favorable / all = ${reduced(red, total)}.`, `P = сприятливі / усі = ${reduced(red, total)}.`),
		};
	}),
	t('probability-dice-sum', 25, 'probability', 3, 'number', (rng) => {
		const sum = rng.int(2, 12);
		const ways = 6 - Math.abs(sum - 7);
		return {
			text: bi(
				`Two fair dice are rolled. Find the probability that the sum is ${sum}. Enter a fraction such as 5/36 or a decimal.`,
				`Кидають два правильні кубики. Знайдіть імовірність того, що сума очок дорівнює ${sum}. Введіть дріб, наприклад 5/36, або десятковий дріб.`,
			),
			answer: ways / 36,
			solution: bi(
				`There are 36 equally likely outcomes. Favorable outcomes: ${ways}. P = ${reduced(ways, 36)}.`,
				`Усього 36 рівноймовірних наслідків. Сприятливих наслідків: ${ways}. P = ${reduced(ways, 36)}.`,
			),
		};
	}),

	// 26. Statistics
	t('mean', 26, 'probability', 1, 'number', (rng) => {
		const count = rng.int(4, 6);
		const mean = rng.int(6, 20);
		let values: number[] = [];
		do {
			const shifts = Array.from({ length: count - 1 }, () => rng.int(-5, 5));
			shifts.push(-shifts.reduce((a, b) => a + b, 0));
			values = shifts.map((shift) => mean + shift);
		} while (values.some((value) => value < 1 || value > 30));
		return {
			text: bi(`Find the mean of the numbers ${values.join(', ')}.`, `Знайдіть середнє арифметичне чисел ${values.join(', ')}.`),
			answer: mean,
			solution: bi(`The sum is ${values.reduce((a, b) => a + b, 0)}, and there are ${count} numbers: ${values.reduce((a, b) => a + b, 0)} / ${count} = ${mean}.`, `Сума дорівнює ${values.reduce((a, b) => a + b, 0)}, чисел ${count}: ${values.reduce((a, b) => a + b, 0)} / ${count} = ${mean}.`),
		};
	}),
	t('median', 26, 'probability', 2, 'number', (rng) => {
		const count = rng.int(5, 8);
		const values = Array.from({ length: count }, () => rng.int(1, 30));
		const sorted = [...values].sort((a, b) => a - b);
		const middle = count % 2 ? sorted[(count - 1) / 2] : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;
		return {
			text: bi(`Find the median of ${values.join(', ')}.`, `Знайдіть медіану набору чисел ${values.join(', ')}.`),
			answer: middle,
			solution: bi(
				`In order: ${sorted.join(', ')}. ${count % 2 ? `The middle number is ${num(middle)}.` : `The two middle numbers are ${sorted[count / 2 - 1]} and ${sorted[count / 2]}, so the median is their average, ${num(middle)}.`}`,
				`У порядку зростання: ${sorted.join(', ')}. ${count % 2 ? `Середнє число: ${numUa(middle)}.` : `Два середні числа ${sorted[count / 2 - 1]} і ${sorted[count / 2]}, тож медіана дорівнює їх середньому арифметичному, ${numUa(middle)}.`}`,
			),
		};
	}),
	t('mode', 26, 'probability', 1, 'number', (rng) => {
		const [mode, ...rest] = distinct(rng, 5, 1, 20);
		const values = rng.shuffle([mode, mode, mode, ...rest, rest[0], rest[1]]);
		return {
			text: bi(`Find the mode of ${values.join(', ')}.`, `Знайдіть моду набору чисел ${values.join(', ')}.`),
			answer: mode,
			solution: bi(`The number ${mode} appears 3 times, more often than any other, so the mode is ${mode}.`, `Число ${mode} трапляється 3 рази, частіше за інші, тож мода дорівнює ${mode}.`),
		};
	}),

	// extra: choosing every number that fits (multi)
	t('divisor-choice', 1, 'numbers', 2, 'multi', (rng) => {
		let n = 0;
		let shown: number[] = [];
		let answer: number[] = [];
		do {
			n = rng.int(2, 8) * 12 + rng.pick([0, 6, 3]);
			shown = rng.shuffle([2, 3, 4, 5, 6, 9]).slice(0, 4);
			answer = shown.map((d, i) => (n % d === 0 ? i : -1)).filter((i) => i >= 0);
		} while (!answer.length || answer.length === shown.length);
		return {
			text: bi(`Select every number from the list that divides ${n} with no remainder.`, `Позначте всі числа зі списку, на які ${n} ділиться без остачі.`),
			options: shown.map(String),
			answer,
			solution: bi(
				`Check each one: ${shown.map((d) => `${n} ${n % d === 0 ? 'is' : 'is not'} divisible by ${d}`).join('; ')}.`,
				`Перевіримо кожне: ${shown.map((d) => `${n} ${n % d === 0 ? 'ділиться' : 'не ділиться'} на ${d}`).join('; ')}.`,
			),
		};
	}),
];

export const TEMPLATE_BY_ID = new Map(TEMPLATES.map((template) => [template.id, template]));
