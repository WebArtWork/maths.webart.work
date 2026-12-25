import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { askUrl } from '../../feature/legal/legal.const';

/** "Report or ask": opens EduDB with this lesson or question filled in, to write to the people of the app. */
@Component({
	selector: 'app-ask-link',
	imports: [TPipe],
	template: `
		<a class="text-sm underline underline-offset-4 print:hidden" [href]="url()" target="_blank" rel="noopener">{{
			'Report or ask' | t
		}}</a>
	`,
})
export class AskLinkComponent {
	private readonly _i18n = inject(I18nService);

	/** The page it is about, for example `/theory/001-fractions`. */
	readonly path = input('');
	/** The lesson, or the text of the question. */
	readonly title = input('');
	/** The id of the question. */
	readonly question = input('');

	protected readonly url = computed(() =>
		askUrl({
			lang: this._i18n.language() ?? '',
			path: this.path(),
			title: this.title(),
			question: this.question(),
		}),
	);
}
