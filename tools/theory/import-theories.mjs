// Turns content/theories/NNN.md into the app's data: src/data/theory, the lazy loaders and the page SEO.
// Format of a theory file: see content/README.md. Run: npm run theories:import
import { readFile, readdir, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = path.join(root, 'content/theories');
const target = path.join(root, 'src/data/theory');
const keys = ['idea', 'rules', 'method', 'example', 'mistakes', 'practice', 'related'];
const expected = ['EN: Short', 'EN: Detailed', 'UA: Коротко', 'UA: Детально'];
const name = 'Maths';
const domain = 'https://maths.webart.work';
const image = '/seo/maths.jpg';

const files = (await readdir(source)).filter((file) => /^\d{3}\.md$/.test(file)).sort();
if (!files.length) throw new Error('No theories found in content/theories');
const total = files.length;
const theories = [];

for (const [index, file] of files.entries()) {
	const text = (await readFile(path.join(source, file), 'utf8')).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	const title = /^## (\d+)\. (.+?) \/ (.+)$/m.exec(text);
	if (!title || Number(title[1]) !== index + 1 || Number(file.slice(0, 3)) !== index + 1)
		throw new Error(`${file}: invalid number or title (numbers must run 001, 002, ... without gaps)`);
	const headings = [...text.matchAll(/^### (.+)$/gm)].map((match) => match[1]);
	if (JSON.stringify(headings) !== JSON.stringify(expected)) throw new Error(`${file}: invalid section order`);
	const sections = text
		.split(/^### .+\n/gm)
		.slice(1)
		.map((section) => section.trim());
	if (sections.some((section) => !section)) throw new Error(`${file}: empty section`);
	if (/—/.test(text)) throw new Error(`${file}: em dash is not allowed`);
	const parseFull = (section) => {
		const lines = section.split('\n').filter((line) => line.trim());
		if (lines.length !== keys.length) throw new Error(`${file}: expected ${keys.length} detailed parts, found ${lines.length}`);
		return lines.map((line) => {
			const match = /^- \*\*(.+?):\*\*\s*(.+)$/.exec(line);
			if (!match) throw new Error(`${file}: invalid detailed part: ${line.slice(0, 40)}`);
			return { label: match[1], text: match[2] };
		});
	};
	const full = { en: parseFull(sections[1]), ua: parseFull(sections[3]) };
	for (const match of text.matchAll(/\(#(\d+)\)/g))
		if (+match[1] < 1 || +match[1] > total) throw new Error(`${file}: unknown related theory #${match[1]}`);
	theories.push({
		n: index + 1,
		slug:
			file.slice(0, 3) +
			'-' +
			title[2]
				.toLowerCase()
				.replace(/['’]/g, '')
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-|-$/g, '')
				.slice(0, 65)
				.replace(/-$/, ''),
		title: { en: title[2], ua: title[3] },
		short: { en: sections[0], ua: sections[2] },
		labels: Object.fromEntries(['en', 'ua'].map((lang) => [lang, full[lang].map((item) => item.label)])),
		full: Object.fromEntries(
			['en', 'ua'].map((lang) => [lang, Object.fromEntries(full[lang].map((item, i) => [keys[i], item.text]))]),
		),
	});
}

const groups = JSON.parse(await readFile(path.join(root, 'content/theory-groups.json'), 'utf8'));
for (const theory of theories)
	if (groups.filter((group) => theory.n >= group.from && theory.n <= group.to).length !== 1)
		throw new Error(`Topic coverage: theory ${theory.n} is in no group or in two`);

await rm(path.join(target, 'topics'), { recursive: true, force: true });
await mkdir(path.join(target, 'topics'), { recursive: true });
for (const theory of theories)
	await writeFile(path.join(target, 'topics', theory.slug + '.json'), JSON.stringify(theory, null, '\t') + '\n');
await writeFile(
	path.join(root, 'src/app/feature/theory/theory.loaders.ts'),
	'export const THEORY_LOADERS: Record<string, () => Promise<{default: unknown}>> = {\n' +
		theories.map((theory) => `\t'${theory.slug}': () => import('../../../data/theory/topics/${theory.slug}.json'),`).join('\n') +
		'\n};\n',
);
await writeFile(path.join(target, 'theories.json'), JSON.stringify(theories, null, '\t') + '\n');
const { n, slug, title, short } = theories[0];
await writeFile(path.join(target, 'sample.json'), JSON.stringify({ n, slug, title, short }, null, '\t') + '\n');
await writeFile(
	path.join(target, 'theories-index.json'),
	JSON.stringify(theories.map(({ n, slug, title }) => ({ n, slug, title })), null, '\t') + '\n',
);
await writeFile(path.join(target, 'groups.json'), JSON.stringify(groups, null, '\t') + '\n');

const companyFile = path.join(root, 'src/data/company/company.json');
const company = JSON.parse(await readFile(companyFile, 'utf8'));
const description = `${total} maths theories in English and Ukrainian, with short explanations, detailed lessons, worked examples and practice.`;
company.name = name;
company.title = 'Maths | Learn it, practise it, prove it';
company.description = description;
company.siteUrl = domain;
company.image = domain + '/logo.svg';
company.logo = '/logo.svg';
company.defaultSeo = { ...company.defaultSeo, title: company.title, description, image };
company.pageSeo = {
	'/': { title: company.title, description, image },
	'/theory': {
		title: 'Maths theories',
		description: `Explore all ${total} maths theories across ${groups.length} topics, from numbers and equations to geometry and probability.`,
		image,
	},
	'/theory/print/short': { title: 'Print short maths theories', robots: 'noindex, nofollow' },
	'/theory/print/full': { title: 'Print full maths theories', robots: 'noindex, nofollow' },
	'/practice': { title: 'Maths practice', description: 'Fresh maths problems every time, checked instantly, with a rating that follows your progress.', image },
	'/climb': { title: 'Maths climb', description: 'Maths problems matched to your rank: solve one and you climb, miss one and you drop.', image },
	'/online': { title: 'Maths online', description: 'Race your class on the same maths problems, run a class, and walk through the Maths World.', image },
	'/world': { title: 'Maths World', description: 'Walk through a hall with a room for every maths topic: read the theories and solve problems at the tables.', image },
	'/privacy': { title: 'Privacy policy', description: 'How Maths handles account information and study progress.', image },
	'/support': { title: 'Support', description: 'Contact the Maths learning platform team.', image },
	'/licenses': { title: 'Licenses and credits', description: 'Software licenses and credits for Maths.', image },
	'/sign-in': { title: 'Sign in', robots: 'noindex, nofollow', image },
	'/profile': { title: 'Your Maths profile', robots: 'noindex, nofollow', image },
};
for (const theory of theories)
	company.pageSeo['/theory/' + theory.slug] = {
		title: theory.title.en,
		description: theory.short.en.replace(/\s+/g, ' ').slice(0, 180),
		image,
	};
await writeFile(companyFile, JSON.stringify(company, null, '\t') + '\n');
console.log(`Imported ${theories.length} bilingual theories and ${groups.length} topics.`);
