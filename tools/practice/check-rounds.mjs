// Checks how race rounds pick their problems and rank players. Run: npm run check:rounds
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = await mkdtemp(path.join(tmpdir(), 'maths-rounds-'));
await build({
	entryPoints: [path.join(root, 'src/app/feature/online/round.util.ts'), path.join(root, 'src/app/feature/practice/practice.templates.ts')],
	outdir: dir,
	entryNames: '[name]',
	bundle: true,
	format: 'esm',
	platform: 'node',
	outExtension: { '.js': '.mjs' },
	logLevel: 'error',
});
const { roundProblems, standings } = await import(pathToFileURL(path.join(dir, 'round.util.mjs')).href);
const { TEMPLATES, TEMPLATE_BY_ID } = await import(pathToFileURL(path.join(dir, 'practice.templates.mjs')).href);
await rm(dir, { recursive: true, force: true });

const groups = [...new Set(TEMPLATES.map((template) => template.group))];
let checked = 0;
for (const scope of ['mixed', ...groups]) {
	for (const count of [3, 5, 10, 20, 30, 50]) {
		for (const seed of [0, 1, 42, 999_999_999, 1_234_567_890]) {
			const ids = roundProblems(seed, scope, count);
			assert.equal(ids.length, count, `${scope}/${count}: wrong number of problems`);
			assert.deepEqual(roundProblems(seed, scope, count), ids, `${scope}/${count}/${seed}: not repeatable`);
			let level = 0;
			for (const id of ids) {
				const [template, problemSeed] = id.split(':');
				const found = TEMPLATE_BY_ID.get(template);
				assert.ok(found, `unknown template in ${id}`);
				assert.ok(scope === 'mixed' || found.group === scope, `${id} is not in ${scope}`);
				assert.ok(Number.isInteger(Number(problemSeed)) && Number(problemSeed) > 0, `bad seed in ${id}`);
				assert.ok(found.rating >= level, `${scope}/${count}/${seed}: problems are not from easy to hard`);
				level = found.rating;
			}
			// a round shows every problem type of its topic once before repeating one
			const types = scope === 'mixed' ? TEMPLATES.length : TEMPLATES.filter((template) => template.group === scope).length;
			const used = ids.slice(0, Math.min(count, types)).map((id) => id.split(':')[0]);
			if (count <= types) assert.equal(new Set(used).size, used.length, `${scope}/${count}: repeats a type early`);
			checked++;
		}
	}
}
assert.notDeepEqual(roundProblems(1, 'mixed', 10), roundProblems(2, 'mixed', 10), 'different seeds give the same round');

// ranking: more correct first, then the faster finish; a player still going ranks below finishers with the same score
const at = (seconds) => new Date(1_700_000_000_000 + seconds * 1000);
const player = (uid, correct, answered, finishedAfter) => ({
	uid,
	name: uid,
	correct,
	answered,
	startedAt: at(0),
	finishedAt: finishedAfter === null ? null : at(finishedAfter),
});
const rows = standings([
	player('slow', 9, 10, 120),
	player('fast', 9, 10, 60),
	player('best', 10, 10, 300),
	player('tie', 9, 10, 60),
	player('going', 9, 6, null),
	player('weak', 4, 10, 30),
]);
assert.equal(rows[0].uid, 'best');
assert.deepEqual(new Set([rows[1].uid, rows[2].uid]), new Set(['fast', 'tie']));
assert.equal(rows[1].rank, 2);
assert.equal(rows[2].rank, 2, 'equal score and time share a rank');
assert.equal(rows[3].uid, 'slow');
assert.equal(rows[3].rank, 4);
assert.equal(rows[4].uid, 'going');
assert.equal(rows[4].timeMs, null);
assert.equal(rows[5].uid, 'weak');
assert.equal(rows[5].rank, 6);
assert.equal(rows[1].timeMs, 60_000);
assert.deepEqual(standings([]), []);

console.log(`Checked ${checked} rounds (every topic, sizes 3 to 50, 5 seeds) and the ranking rules.`);
