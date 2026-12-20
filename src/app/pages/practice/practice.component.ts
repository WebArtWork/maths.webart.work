import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { PracticeService } from '../../feature/practice/practice.service';
import { TEMPLATES } from '../../feature/practice/practice.templates';
import { THEORY_GROUPS } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** The practice hub: every topic, mixed practice and the missed problems that are due. */
@Component({
	imports: [RouterLink, TPipe],
	templateUrl: './practice.component.html',
})
export class PracticeComponent {
	private readonly _i18n = inject(I18nService);
	protected readonly practice = inject(PracticeService);
	protected readonly lang = computed(() => langOf(this._i18n.language()));
	/** Personal numbers are read in the browser only, so the prerendered page is the same for everyone. */
	protected readonly ready = signal(false);

	protected readonly topics = THEORY_GROUPS.map((group) => ({
		id: group.id,
		label: group.label,
		labelUa: group.labelUa ?? group.label,
		problems: TEMPLATES.filter((template) => template.group === group.id).length,
	}));

	constructor() {
		afterNextRender(() => this.ready.set(true));
	}

	protected accuracy(id: string): number | null {
		const stat = this.practice.topics()[id];
		return stat?.answered ? Math.round((stat.correct / stat.answered) * 100) : null;
	}
}
