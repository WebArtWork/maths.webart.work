// Checks the imported theory data (and, with --built, the prerendered pages). Run: npm run check:content
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFile(path.join(root, rel), 'utf8');
const built = process.argv.includes('--built');
const theories = JSON.parse(await read('src/data/theory/theories.json'));
const groups = JSON.parse(await read('content/theory-groups.json'));
const company = JSON.parse(await read('src/data/company/company.json'));
const keys = ['idea', 'rules', 'method', 'example', 'mistakes', 'practice', 'related'];
assert(theories.length > 0);
assert.equal(new Set(theories.map((t) => t.slug)).size, theories.length);
assert.deepEqual(theories.map((t) => t.n), Array.from({ length: theories.length }, (_, i) => i + 1));
const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
for (const theory of theories) {
	assert.equal(groups.filter((g) => theory.n >= g.from && theory.n <= g.to).length, 1, `${theory.n}: topic coverage`);
	for (const lang of ['en', 'ua']) {
		assert(theory.title[lang] && theory.short[lang], `${theory.n}: ${lang} text`);
		assert.deepEqual(Object.keys(theory.full[lang]), keys);
		assert.equal(theory.labels[lang].length, keys.length);
		for (const value of Object.values(theory.full[lang])) assert(value.length > 0);
		for (const match of theory.full[lang].related.matchAll(/\(#(\d+)\)/g)) assert(theories.some((t) => t.n === +match[1]), `${theory.n}: related #${match[1]}`);
	}
	const route = '/theory/' + theory.slug;
	assert.equal(company.pageSeo[route].title, theory.title.en);
	if (built) {
		const html = await read('dist/app/browser' + route + '/index.html');
		assert(html.includes(escape(theory.title.en)), `${route}: title not rendered`);
		assert(html.includes(escape(theory.short.en)), `${route}: short explanation not rendered`);
		assert(html.includes('https://maths.webart.work' + route), `${route}: canonical domain`);
	}
}
if (built) {
	const fullPrint = await read('dist/app/browser/theory/print/full/index.html');
	const shortPrint = await read('dist/app/browser/theory/print/short/index.html');
	for (const theory of theories) {
		assert(shortPrint.includes(escape(theory.short.en)), `${theory.n}: short print content`);
		for (const value of Object.values(theory.full.en)) assert(fullPrint.includes(escape(value)), `${theory.n}: full print content`);
	}
}
console.log(`Verified ${theories.length} theories in both languages, ${groups.length} topics, related references and${built ? ' prerendered' : ''} lesson metadata.`);
