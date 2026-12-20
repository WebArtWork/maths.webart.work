import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { ClassesService } from '../../feature/online/classes.service';
import { THEORY_GROUPS } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** A tournament: a name and a topic. Players join with the invite link, and the first race opens on the next page. */
@Component({
	imports: [RouterLink, TPipe],
	templateUrl: './tournament-form.component.html',
})
export class TournamentFormComponent {
	private readonly _classes = inject(ClassesService);
	private readonly _router = inject(Router);
	private readonly _i18n = inject(I18nService);

	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly topics = THEORY_GROUPS.map((group) => ({ id: group.id, en: group.label, ua: group.labelUa ?? group.label }));
	protected readonly title = signal('');
	protected readonly topic = signal('mixed');
	protected readonly submitted = signal(false);
	protected readonly saving = signal(false);
	protected readonly failed = signal(false);

	protected value(event: Event): string {
		return (event.target as HTMLInputElement).value;
	}

	protected async submit(event: Event) {
		event.preventDefault();
		this.submitted.set(true);
		const title = this.title().trim();
		if (!title || title.length > 200 || this.saving()) return;
		this.saving.set(true);
		this.failed.set(false);
		try {
			const id = await this._classes.createTournament({ title, topic: this.topic() });
			await this._router.navigate(['/round', id]);
		} catch (error) {
			console.error('Could not create the tournament.', error);
			this.failed.set(true);
		} finally {
			this.saving.set(false);
		}
	}
}
