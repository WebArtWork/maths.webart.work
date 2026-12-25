// Builds thousands of problems from every template and checks them, and the races. Run: npm run check:practice
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkRounds, checkTemplates } from '@wawjs/edu-practice/testing';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = await mkdtemp(path.join(root, 'node_modules/.check-practice-'));
const outfile = path.join(dir, 'templates.mjs');
await build({
	entryPoints: [path.join(root, 'src/app/feature/practice/practice.templates.ts')],
	outfile,
	bundle: true,
	format: 'esm',
	platform: 'node',
	logLevel: 'error',
});
const { TEMPLATES } = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const divisors = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const numbersIn = (text) => [...text.matchAll(/-?\d+/g)].map((m) => Number(m[0]));

// independent solvers for some templates: they read the numbers back from the text
const solvers = {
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

const { problems, templates, solvers: solved } = checkTemplates(TEMPLATES, { solvers });
const { rounds } = checkRounds(TEMPLATES);
console.log(`Checked ${problems} problems from ${templates} templates, ${solved} independent solvers and ${rounds} races.`);
