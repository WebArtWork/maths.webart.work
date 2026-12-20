import { Problem } from '../practice/practice.interface';
import { PracticeService } from '../practice/practice.service';
import { TEMPLATES } from '../practice/practice.templates';

/**
 * A new practice problem for one theory, by its number. A template that was not just used is
 * preferred, so the next problem at a table is not the same kind as the last one.
 */
export function problemFor(practice: PracticeService, theory: number, avoidTemplate?: string): Problem | null {
	const pool = TEMPLATES.filter((template) => template.theory === theory);
	if (!pool.length) return null;
	const fresh = pool.filter((template) => template.id !== avoidTemplate);
	const choices = fresh.length ? fresh : pool;
	const template = choices[Math.floor(Math.random() * choices.length)];
	return practice.build(`${template.id}:${Math.floor(Math.random() * 1_000_000_000)}`);
}
