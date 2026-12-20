import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../feature/auth/auth.service';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { ClassesService } from '../../feature/online/classes.service';
import { DURATIONS, WEEKDAYS, WEEKDAYS_SHORT } from '../../feature/online/online.const';
import { ClassInput } from '../../feature/online/online.interface';
import { THEORY_GROUPS } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Create a class, weekly or without a schedule, or edit one (`?id=`). Members join by email or by an invite link. */
@Component({
	imports: [TPipe],
	templateUrl: './class-form.component.html',
})
export class ClassFormComponent {
	private readonly _router = inject(Router);
	private readonly _classes = inject(ClassesService);
	private readonly _auth = inject(AuthService);
	private readonly _i18n = inject(I18nService);
	private readonly _form = viewChild<ElementRef<HTMLFormElement>>('form');
	/** The class being edited, or `null` when creating a new one. */
	private readonly _id = inject(ActivatedRoute).snapshot.queryParamMap.get('id');

	protected readonly weekdays = WEEKDAYS;
	protected readonly weekdaysShort = WEEKDAYS_SHORT;
	protected readonly durations = DURATIONS;
	protected readonly editing = !!this._id;
	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly topics = THEORY_GROUPS.map((group) => ({ id: group.id, en: group.label, ua: group.labelUa ?? group.label }));

	protected readonly title = signal('');
	protected readonly topic = signal('mixed');
	/** Off: no days or time, the owner starts a race whenever they like. */
	protected readonly weekly = signal(false);
	protected readonly days = signal<number[]>([(new Date().getDay() + 6) % 7]);
	protected readonly time = signal('17:00');
	protected readonly duration = signal(60);
	/** On: anyone signed in with the link joins, and the class lists no emails. Off: class mates by email. */
	protected readonly joinByLink = signal(true);
	protected readonly emails = signal<string[]>([]);
	protected readonly emailDraft = signal('');
	protected readonly emailError = signal('');
	protected readonly submitted = signal(false);
	protected readonly loading = signal(!!this._id);
	protected readonly saving = signal(false);
	protected readonly saveFailed = signal(false);
	protected readonly loadFailed = signal(false);

	protected readonly errors = computed(() => {
		const errors: Record<string, string> = {};
		if (!this.title().trim()) errors['title'] = 'Enter a name for the class.';
		if (this.weekly() && !this.days().length) errors['days'] = 'Pick at least one day.';
		if (this.weekly() && !this.time()) errors['time'] = 'Pick a start time.';
		return errors;
	});

	constructor() {
		if (this._id) void this._loadExisting(this._id);
	}

	protected value(event: Event): string {
		return (event.target as HTMLInputElement).value;
	}

	protected checked(event: Event): boolean {
		return (event.target as HTMLInputElement).checked;
	}

	protected setEmailDraft(value: string) {
		this.emailDraft.set(value);
		this.emailError.set('');
	}

	protected addEmail() {
		const email = this.emailDraft().trim().toLowerCase();
		if (!email) return;
		if (!EMAIL.test(email)) {
			this.emailError.set('Enter a valid email address.');
		} else if (this.emails().includes(email)) {
			this.emailError.set('This email is already on the list.');
		} else {
			this.emails.update((emails) => [...emails, email]);
			this.setEmailDraft('');
		}
	}

	protected removeEmail(email: string) {
		this.emails.update((emails) => emails.filter((item) => item !== email));
	}

	protected toggleDay(day: number) {
		this.days.update((days) => (days.includes(day) ? days.filter((item) => item !== day) : [...days, day].sort()));
	}

	protected async submit(event: Event) {
		event.preventDefault();
		if (this.saving()) return;
		this.submitted.set(true);
		// an address typed but not added yet still counts; a bad one stops the save
		if (!this.joinByLink() && this.emailDraft().trim()) this.addEmail();

		if (Object.keys(this.errors()).length || this.emailError()) {
			// after the errors render, move to the first field that has one
			setTimeout(() => {
				const first = this._form()?.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
				const target = first?.matches('input,select,button') ? first : first?.querySelector<HTMLElement>('input,select,button');
				target?.focus();
			});
			return;
		}

		this.saving.set(true);
		this.saveFailed.set(false);
		try {
			const input = this._input();
			let id = this._id;
			if (id) await this._classes.update(id, input);
			else id = await this._classes.create(input);
			await this._router.navigate(['/class', id]);
		} catch (error) {
			console.error('Could not save the class.', error);
			this.saveFailed.set(true);
		} finally {
			this.saving.set(false);
		}
	}

	private _input(): ClassInput {
		const weekly = this.weekly();
		const byLink = this.joinByLink();
		return {
			title: this.title().trim(),
			weekly,
			// a class without a schedule keeps no days or time
			days: weekly ? this.days() : [],
			time: weekly ? this.time() : '',
			duration: weekly ? this.duration() : 60,
			topic: this.topic(),
			// whoever has the link sees the class, so it lists no emails then
			emails: byLink ? [] : this.emails(),
			joinByLink: byLink,
		};
	}

	private async _loadExisting(id: string) {
		try {
			const [item, user] = await Promise.all([this._classes.get(id), this._auth.whenReady()]);
			if (!item) throw new Error('Class not found.');
			// only the owner edits; everyone else goes to the class page
			if (item.ownerUid !== user?.uid) {
				await this._router.navigate(['/class', id], { replaceUrl: true });
				return;
			}
			this.title.set(item.title);
			this.topic.set(item.topic);
			this.weekly.set(item.weekly);
			if (item.weekly) {
				this.days.set(item.days);
				this.time.set(item.time);
				this.duration.set(item.duration);
			}
			this.joinByLink.set(item.joinByLink);
			this.emails.set(item.emails);
		} catch (error) {
			console.error('Could not load the class.', error);
			this.loadFailed.set(true);
		} finally {
			this.loading.set(false);
		}
	}
}
