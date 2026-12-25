import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AskLinkComponent } from '../../components/ask-link/ask-link.component';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { ROUND_SIZE } from '../../feature/practice/practice.const';
import { Problem } from '../../feature/practice/practice.interface';
import { PracticeService } from '../../feature/practice/practice.service';
import { answerText, check, Verdict } from '../../feature/practice/practice.util';
import { THEORY_GROUPS, theoryByNumber } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** A round of problems for one topic, for all topics mixed, or for the missed problems that are due. */
@Component({
	imports: [AskLinkComponent, RouterLink, TPipe],
	templateUrl: './practice-run.component.html',
})
export class PracticeRunComponent {
	private readonly _i18n = inject(I18nService);
	private readonly _practice = inject(PracticeService);
	protected readonly scope = inject(ActivatedRoute).snapshot.params['scope'] as string;
	protected readonly group = THEORY_GROUPS.find((group) => group.id === this.scope);
	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly roundSize = ROUND_SIZE;

	protected readonly problem = signal<Problem | null>(null);
	protected readonly typed = signal('');
	protected readonly chosen = signal<number[]>([]);
	protected readonly verdict = signal<Verdict | null>(null);
	protected readonly hint = signal(false);
	protected readonly index = signal(0);
	protected readonly correctCount = signal(0);
	protected readonly finished = signal(false);
	private readonly _seen: string[] = [];

	protected readonly rating = this._practice.rating;
	protected readonly title = computed(() => {
		if (this.scope === 'mixed') return 'Mixed practice';
		if (this.scope === 'review') return 'Mistakes to review';
		return this.group ? (this.lang() === 'ua' ? (this.group.labelUa ?? this.group.label) : this.group.label) : 'Practice';
	});
	protected readonly theorySlug = computed(() => {
		const problem = this.problem();
		return problem ? theoryByNumber(problem.theory)?.slug : undefined;
	});
	protected readonly correctText = computed(() => {
		const problem = this.problem();
		return problem ? answerText(problem) : '';
	});

	constructor() {
		// problems are random, so they are made in the browser only and the prerendered page stays the same for everyone
		afterNextRender(() => this._load());
	}

	protected toggle(index: number) {
		if (this.verdict()) return;
		const problem = this.problem()!;
		if (problem.kind === 'choice') this.chosen.set([index]);
		else this.chosen.update((list) => (list.includes(index) ? list.filter((item) => item !== index) : [...list, index]));
	}

	protected onType(event: Event) {
		this.typed.set((event.target as HTMLInputElement).value);
		this.hint.set(false);
	}

	protected submit() {
		const problem = this.problem();
		if (!problem || this.verdict()) return;
		const input = problem.kind === 'number' || problem.kind === 'roots' ? this.typed() : this.chosen();
		const verdict = check(problem, input);
		if (verdict.unreadable) {
			this.hint.set(true);
			return;
		}
		this._practice.record(problem, verdict, this.scope === 'review');
		if (verdict.correct) this.correctCount.update((count) => count + 1);
		this.verdict.set(verdict);
	}

	protected next() {
		if (this.index() + 1 >= ROUND_SIZE) {
			this.finished.set(true);
			return;
		}
		this.index.update((value) => value + 1);
		this._load();
	}

	protected again() {
		this.index.set(0);
		this.correctCount.set(0);
		this.finished.set(false);
		this._seen.length = 0;
		this._load();
	}

	private _load() {
		const problem = this._practice.next(this.scope, this._seen.slice(-4));
		this.verdict.set(null);
		this.typed.set('');
		this.chosen.set([]);
		this.hint.set(false);
		this.problem.set(problem);
		if (problem) this._seen.push(problem.id);
		else this.finished.set(true);
	}
}
