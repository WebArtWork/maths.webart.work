import { isPlatformBrowser } from '@angular/common';
import { computed, inject, PLATFORM_ID, Service, signal } from '@angular/core';
import { MistakeItem, Problem } from './practice.interface';
import { MIN_RATING, rankOf, ratingChange, REVIEW_DAYS, START_RATING, XP } from './practice.const';
import { TEMPLATES, TEMPLATE_BY_ID } from './practice.templates';
import { createRng, Verdict } from './practice.util';

const STORAGE_KEY = 'maths_progress';
const DAY = 24 * 60 * 60 * 1000;

interface TopicStat {
	answered: number;
	correct: number;
}

interface Saved {
	rating: number;
	answered: number;
	xp: number;
	streak: number;
	/** The last day (local) with an answer, as yyyy-mm-dd. */
	lastDay: string;
	topics: Record<string, TopicStat>;
	mistakes: MistakeItem[];
}

const EMPTY: Saved = { rating: START_RATING, answered: 0, xp: 0, streak: 0, lastDay: '', topics: {}, mistakes: [] };

const dayKey = (time: number) => {
	const date = new Date(time);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** The learner's rating, xp, streak and missed problems, kept in the browser. */
@Service()
export class PracticeService {
	private readonly _isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly _state = signal<Saved>(this._load());

	readonly rating = computed(() => this._state().rating);
	readonly answered = computed(() => this._state().answered);
	readonly xp = computed(() => this._state().xp);
	/** Follows the rating: it goes up with solved problems and down with missed ones. */
	readonly rank = computed(() => rankOf(this._state().rating));
	readonly streak = computed(() => {
		const { streak, lastDay } = this._state();
		const today = dayKey(Date.now());
		return lastDay === today || lastDay === dayKey(Date.now() - DAY) ? streak : 0;
	});
	readonly topics = computed(() => this._state().topics);
	readonly mistakes = computed(() => this._state().mistakes);
	/** How many missed problems are due to be asked again now. */
	readonly dueCount = computed(() => this._state().mistakes.filter((item) => item.due <= Date.now()).length);

	/** Rebuilds a problem from its id (`template:seed`); null for an id of a template that no longer exists. */
	build(id: string): Problem | null {
		const [templateId, seed] = id.split(':');
		const template = TEMPLATE_BY_ID.get(templateId);
		if (!template || !seed) return null;
		const made = template.make(createRng(Number(seed)));
		return {
			id,
			template: template.id,
			theory: template.theory,
			group: template.group,
			level: template.level,
			rating: template.rating,
			kind: template.kind,
			...made,
		};
	}

	/**
	 * The next problem: from one topic (a group id), from the whole programme ('mixed') or from the
	 * missed ones that are due ('review'). New problems are picked near the learner's rating.
	 */
	next(scope: string, avoid: string[] = []): Problem | null {
		if (scope === 'review') {
			const due = this._state().mistakes.filter((item) => item.due <= Date.now() && !avoid.includes(item.id));
			return due.length ? this.build(due[0].id) : null;
		}
		const pool = TEMPLATES.filter((template) => scope === 'mixed' || template.group === scope);
		if (!pool.length) return null;
		const rating = this._state().rating;
		// weight each template by how close its rating is to the learner's: a bell curve, so a beginner is not given hard problems
		const weighted = pool.map((template) => ({ template, weight: Math.max(0.001, Math.exp(-(((template.rating - rating) / 150) ** 2))) }));
		const recent = new Set(avoid.map((id) => id.split(':')[0]));
		const fresh = weighted.filter((item) => !recent.has(item.template.id));
		const options = fresh.length ? fresh : weighted;
		let pick = Math.random() * options.reduce((sum, item) => sum + item.weight, 0);
		let chosen = options[0].template;
		for (const item of options) {
			pick -= item.weight;
			if (pick <= 0) {
				chosen = item.template;
				break;
			}
		}
		return this.build(`${chosen.id}:${Math.floor(Math.random() * 1_000_000_000)}`);
	}

	/** Records an answer: rating, xp, streak, topic totals and the missed-problem queue. */
	record(problem: Problem, verdict: Verdict, fromReview = false): void {
		if (verdict.unreadable) return;
		const now = Date.now();
		const state = structuredClone(this._state());
		state.rating += ratingChange(state.rating, state.answered, problem.rating, verdict.score);
		state.rating = Math.max(MIN_RATING, state.rating);
		state.answered += 1;
		state.xp += XP.attempt + (verdict.correct ? XP.correct : 0);
		const today = dayKey(now);
		if (state.lastDay !== today) {
			state.streak = state.lastDay === dayKey(now - DAY) ? state.streak + 1 : 1;
			state.lastDay = today;
		}
		const stat = state.topics[problem.group] ?? { answered: 0, correct: 0 };
		stat.answered += 1;
		if (verdict.correct) stat.correct += 1;
		state.topics[problem.group] = stat;

		const existing = state.mistakes.find((item) => item.id === problem.id);
		if (!verdict.correct) {
			if (existing) {
				existing.step = 0;
				existing.due = now + REVIEW_DAYS[0] * DAY;
			} else {
				state.mistakes.push({ id: problem.id, step: 0, due: now + REVIEW_DAYS[0] * DAY });
			}
		} else if (existing && fromReview) {
			if (existing.step + 1 >= REVIEW_DAYS.length) state.mistakes = state.mistakes.filter((item) => item !== existing);
			else {
				existing.step += 1;
				existing.due = now + REVIEW_DAYS[existing.step] * DAY;
			}
		}
		this._state.set(state);
		this._save(state);
	}

	private _load(): Saved {
		if (!this._isBrowser) return structuredClone(EMPTY);
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			return raw ? { ...structuredClone(EMPTY), ...(JSON.parse(raw) as Partial<Saved>) } : structuredClone(EMPTY);
		} catch {
			return structuredClone(EMPTY);
		}
	}

	private _save(state: Saved): void {
		if (!this._isBrowser) return;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
		} catch {
			// storage full or blocked: progress lasts for this visit only
		}
	}
}
