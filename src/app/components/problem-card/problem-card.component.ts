import { afterNextRender, Component, computed, ElementRef, inject, input, linkedSignal, output, viewChild } from '@angular/core';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { Problem } from '../../feature/practice/practice.interface';
import { check, Verdict } from '../../feature/practice/practice.util';
import { langOf } from '../../feature/theory/theory.util';

/**
 * One problem to answer, without its solution: used where the answer is judged by the page (a round of a
 * tournament). It resets itself whenever it gets another problem, and emits the verdict once.
 */
@Component({
	selector: 'app-problem-card',
	imports: [TPipe],
	templateUrl: './problem-card.component.html',
})
export class ProblemCardComponent {
	private readonly _i18n = inject(I18nService);
	private readonly _field = viewChild<ElementRef<HTMLInputElement>>('field');

	readonly problem = input.required<Problem>();
	readonly submitted = output<Verdict>();

	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly typed = linkedSignal<Problem, string>({ source: this.problem, computation: () => '' });
	protected readonly chosen = linkedSignal<Problem, number[]>({ source: this.problem, computation: () => [] });
	protected readonly hint = linkedSignal<Problem, boolean>({ source: this.problem, computation: () => false });

	constructor() {
		afterNextRender(() => this._field()?.nativeElement.focus());
	}

	protected onType(event: Event) {
		this.typed.set((event.target as HTMLInputElement).value);
		this.hint.set(false);
	}

	protected toggle(index: number) {
		if (this.problem().kind === 'choice') this.chosen.set([index]);
		else this.chosen.update((list) => (list.includes(index) ? list.filter((item) => item !== index) : [...list, index]));
	}

	protected submit() {
		const problem = this.problem();
		const verdict = check(problem, problem.kind === 'number' || problem.kind === 'roots' ? this.typed() : this.chosen());
		if (verdict.unreadable) {
			this.hint.set(true);
			return;
		}
		this.submitted.emit(verdict);
	}
}
