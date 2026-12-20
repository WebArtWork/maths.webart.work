import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProblemCardComponent } from '../../components/problem-card/problem-card.component';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { Problem } from '../../feature/practice/practice.interface';
import { PracticeService } from '../../feature/practice/practice.service';
import { answerText, Verdict } from '../../feature/practice/practice.util';
import { THEORY_GROUPS, theoryByNumber } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** What the last answer did: how far the rating moved, and whether the rank changed with it. */
interface Outcome {
	verdict: Verdict;
	delta: number;
	rankChange: 'up' | 'down' | null;
}

/**
 * Climb: an endless stream of problems matched to your rank. Solve one and the rating (and rank) goes up,
 * miss one and it goes down, so the next problem is always near what you can do. It is practice that adapts.
 */
@Component({
	imports: [ProblemCardComponent, RouterLink, TPipe],
	templateUrl: './climb.component.html',
})
export class ClimbComponent {
	private readonly _practice = inject(PracticeService);
	private readonly _i18n = inject(I18nService);
	private readonly _seen: string[] = [];

	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly rating = this._practice.rating;
	protected readonly rank = this._practice.rank;
	protected readonly topics = THEORY_GROUPS.map((group) => ({ id: group.id, en: group.label, ua: group.labelUa ?? group.label }));

	protected readonly ready = signal(false);
	protected readonly scope = signal('mixed');
	protected readonly problem = signal<Problem | null>(null);
	protected readonly outcome = signal<Outcome | null>(null);
	/** Correct answers in a row this visit. */
	protected readonly run = signal(0);
	protected readonly best = signal(0);

	protected readonly rankName = computed(() => (this.lang() === 'ua' ? this.rank().rank.nameUa : this.rank().rank.name));
	protected readonly nextName = computed(() => {
		const next = this.rank().next;
		return next ? (this.lang() === 'ua' ? next.nameUa : next.name) : '';
	});
	protected readonly correctText = computed(() => {
		const problem = this.problem();
		return problem ? answerText(problem) : '';
	});
	protected readonly theorySlug = computed(() => {
		const problem = this.problem();
		return problem ? theoryByNumber(problem.theory)?.slug : undefined;
	});

	constructor() {
		// problems are random, so they are made in the browser only and the prerendered page stays the same for everyone
		afterNextRender(() => {
			this.ready.set(true);
			this._load();
		});
	}

	protected setScope(event: Event) {
		this.scope.set((event.target as HTMLSelectElement).value);
		this._seen.length = 0;
		this._load();
	}

	protected answered(verdict: Verdict) {
		this._finish(verdict);
	}

	/** Giving up counts as a miss, so skipping a hard problem does not keep the rating safe. */
	protected giveUp() {
		this._finish({ correct: false, score: 0 });
	}

	protected next() {
		this._load();
	}

	private _finish(verdict: Verdict) {
		const problem = this.problem();
		if (!problem || this.outcome()) return;
		const before = this.rating();
		const rankBefore = this.rank().rank.from;
		this._practice.record(problem, verdict);
		const rankAfter = this.rank().rank.from;
		this.outcome.set({ verdict, delta: this.rating() - before, rankChange: rankAfter > rankBefore ? 'up' : rankAfter < rankBefore ? 'down' : null });
		if (verdict.correct) {
			this.run.update((count) => count + 1);
			this.best.update((best) => Math.max(best, this.run()));
		} else {
			this.run.set(0);
		}
	}

	private _load() {
		this.outcome.set(null);
		const problem = this._practice.next(this.scope(), this._seen.slice(-5));
		this.problem.set(problem);
		if (problem) this._seen.push(problem.id);
	}
}
