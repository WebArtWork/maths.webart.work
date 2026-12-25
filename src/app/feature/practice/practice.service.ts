import { isPlatformBrowser } from '@angular/common';
import { computed, inject, PLATFORM_ID, Service, signal } from '@angular/core';
import { currentStreak, dueMistakes, emptyProgress, Problem, Progress, rankOf, recordAnswer, Verdict } from '@wawjs/edu-practice';
import { BANK } from './practice.bank';
import { RANKS } from './practice.const';

const STORAGE_KEY = 'maths_progress';

/** The learner's rating, xp, streak and missed problems, kept in the browser. */
@Service()
export class PracticeService {
	private readonly _isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly _state = signal<Progress>(this._load());

	readonly rating = computed(() => this._state().rating);
	readonly answered = computed(() => this._state().answered);
	readonly xp = computed(() => this._state().xp);
	/** Follows the rating: it goes up with solved problems and down with missed ones. */
	readonly rank = computed(() => rankOf(RANKS, this._state().rating));
	readonly streak = computed(() => currentStreak(this._state()));
	readonly topics = computed(() => this._state().topics);
	readonly mistakes = computed(() => this._state().mistakes);
	/** How many missed problems are due to be asked again now. */
	readonly dueCount = computed(() => dueMistakes(this._state()).length);

	/** Rebuilds a problem from its id (`template:seed`); null for an id of a template that no longer exists. */
	build(id: string): Problem | null {
		return BANK.build(id);
	}

	/**
	 * The next problem: from one topic (a group id), from the whole programme ('mixed') or from the
	 * missed ones that are due ('review'). New problems are picked near the learner's rating.
	 */
	next(scope: string, avoid: string[] = []): Problem | null {
		if (scope !== 'review') return BANK.pick(scope, this._state().rating, avoid);
		const due = dueMistakes(this._state()).find((item) => !avoid.includes(item.id));
		return due ? this.build(due.id) : null;
	}

	/** Records an answer: rating, xp, streak, topic totals and the missed-problem queue. */
	record(problem: Problem, verdict: Verdict, fromReview = false): void {
		if (verdict.unreadable) return;
		const state = recordAnswer(this._state(), problem, verdict, { review: fromReview });
		this._state.set(state);
		this._save(state);
	}

	private _load(): Progress {
		if (!this._isBrowser) return emptyProgress();
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			return raw ? { ...emptyProgress(), ...(JSON.parse(raw) as Partial<Progress>) } : emptyProgress();
		} catch {
			return emptyProgress();
		}
	}

	private _save(state: Progress): void {
		if (!this._isBrowser) return;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
		} catch {
			// storage full or blocked: progress lasts for this visit only
		}
	}
}
