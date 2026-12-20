// Generates many problems from every template and checks them. Run: npm run check:practice
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = await mkdtemp(path.join(tmpdir(), 'maths-check-'));
const out = path.join(dir, 'bundle.mjs');
await build({
	entryPoints: [path.join(root, 'src/app/feature/practice/practice.templates.ts'), path.join(root, 'src/app/feature/practice/practice.util.ts')],
	outdir: dir,
	bundle: true,
	format: 'esm',
	platform: 'node',
	outExtension: { '.js': '.mjs' },
	logLevel: 'error',
});
const { TEMPLATES } = await import(pathToFileURL(path.join(dir, 'practice.templates.mjs')).href);
const { createRng, check, parseNumber } = await import(pathToFileURL(path.join(dir, 'practice.util.mjs')).href);

const SEEDS = 400;
const divisors = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const numbersIn = (text) => [...text.matchAll(/-?\d+/g)].map((m) => Number(m[0]));

// independent solvers for some templates: they read the numbers back from the text
const independent = {
	'divisor-count': (p) => divisors(numbersIn(p.text.en)[0]).length,
	'add-to-20': (p) => numbersIn(p.text.en).reduce((a, b) => a + b, 0),
	'add-to-100': (p) => numbersIn(p.text.en).reduce((a, b) => a + b, 0),
	'add-3-digit': (p) => numbersIn(p.text.en).reduce((a, b) => a + b, 0),
	'subtract-to-20': (p) => { const [a, b] = numbersIn(p.text.en.replace('\u2212', ' ')); return a - b; },
	'subtract-to-100': (p) => { const [a, b] = numbersIn(p.text.en.replace('\u2212', ' ')); return a - b; },
	'times-table': (p) => numbersIn(p.text.en).reduce((a, b) => a * b, 1),
	'multiply-2-digit': (p) => numbersIn(p.text.en).reduce((a, b) => a * b, 1),
	'division-table': (p) => { const [a, b] = numbersIn(p.text.en); return a / b; },
	'divide-2-digit': (p) => { const [a, b] = numbersIn(p.text.en); return a / b; },
	'order-of-operations': (p) => Function(`return ${p.text.en.replace('Calculate ', '').replace(/\.$/, '').replaceAll('\u00d7', '*').replaceAll('\u2212', '-')}`)(),
	gcd: (p) => { const [a, b] = numbersIn(p.text.en); return gcd(a, b); },
	lcm: (p) => { const [a, b] = numbersIn(p.text.en); return (a * b) / gcd(a, b); },
	'percent-of': (p) => { const [pc, n] = numbersIn(p.text.en); return (n * pc) / 100; },
	'square-root': (p) => Math.sqrt(numbersIn(p.text.en)[0]),
	'difference-of-squares': (p) => { const [a, b] = numbersIn(p.text.en); return a * a - b * b; },
	'meeting-time': (p) => { const [d, v1, v2] = numbersIn(p.text.en); return d / (v1 + v2); },
	'work-together': (p) => { const [a, b] = numbersIn(p.text.en); return 1 / (1 / a + 1 / b); },
	permutations: (p) => { let r = 1; for (let i = 2; i <= numbersIn(p.text.en)[0]; i++) r *= i; return r; },
	'probability-dice-sum': (p) => {
		const sum = numbersIn(p.text.en)[0];
		let ways = 0;
		for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === sum) ways++;
		return ways / 36;
	},
	median: (p) => {
		const values = p.text.en.replace(/^.*of /, '').replace(/\.$/, '').split(', ').map(Number).sort((a, b) => a - b);
		const n = values.length;
		return n % 2 ? values[(n - 1) / 2] : (values[n / 2 - 1] + values[n / 2]) / 2;
	},
	mean: (p) => { const v = p.text.en.replace(/^.*numbers /, '').replace(/\.$/, '').split(', ').map(Number); return v.reduce((a, b) => a + b, 0) / v.length; },
};

let total = 0;
for (const template of TEMPLATES) {
	const seen = new Set();
	for (let seed = 1; seed <= SEEDS; seed++) {
		const problem = { ...template, ...template.make(createRng(seed * 7919)) };
		const where = `${template.id} seed ${seed * 7919}`;
		for (const lang of ['en', 'ua']) {
			assert(problem.text[lang].length > 10, `${where}: ${lang} text`);
			assert(problem.solution[lang].length > 10, `${where}: ${lang} solution`);
			for (const bad of ['NaN', 'undefined', 'Infinity', '[object']) {
				assert(!problem.text[lang].includes(bad) && !problem.solution[lang].includes(bad), `${where}: ${lang} contains ${bad}`);
			}
			assert(!problem.text[lang].includes('—') && !problem.solution[lang].includes('—'), `${where}: em dash`);
		}
		assert.notEqual(problem.text.en, problem.text.ua, `${where}: texts identical`);
		const answers = Array.isArray(problem.answer) ? problem.answer : [problem.answer];
		for (const value of answers) assert(Number.isFinite(value), `${where}: answer ${value}`);
		if (template.kind === 'number') {
			// the decimal answer must be typable exactly: integers, halves, quarters or a simple fraction
			assert(Math.abs(problem.answer * 1000 - Math.round(problem.answer * 1000)) < 1e-6 || /\//.test(problem.text.en), `${where}: long decimal ${problem.answer}`);
		}
		if (template.kind === 'choice' || template.kind === 'multi') {
			assert(new Set(problem.options).size === problem.options.length, `${where}: duplicate options`);
			for (const index of answers) assert(index >= 0 && index < problem.options.length, `${where}: answer index`);
		}
		// the right answer must be accepted by the checker
		const input = template.kind === 'number' ? String(problem.answer) : template.kind === 'roots' ? problem.answer.join('; ') : answers;
		assert(check(problem, input).correct, `${where}: its own answer is rejected`);
		const solver = independent[template.id];
		if (solver) {
			const expected = solver(problem);
			if (expected !== null) assert(Math.abs(expected - problem.answer) < 1e-9, `${where}: expected ${expected}, answer ${problem.answer}\n${problem.text.en}`);
		}
		seen.add(problem.text.en);
		total++;
	}
	assert(seen.size > 5, `${template.id}: only ${seen.size} different problems in ${SEEDS} seeds`);
}
assert.equal(parseNumber('3/8'), 0.375);
assert.equal(parseNumber('−2,5'), -2.5);
assert(Number.isNaN(parseNumber('abc')));
await rm(dir, { recursive: true, force: true });
console.log(`Checked ${total} problems from ${TEMPLATES.length} templates: texts, solutions, answers and ${Object.values(independent).filter(Boolean).length} independent solvers.`);
