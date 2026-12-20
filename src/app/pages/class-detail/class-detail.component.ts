import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../feature/auth/auth.service';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { CONTACT_EMAIL } from '../../feature/legal/legal.const';
import { ClassesService } from '../../feature/online/classes.service';
import { longDays, upcomingLessons } from '../../feature/online/online.const';
import { ClassItem } from '../../feature/online/online.interface';
import { THEORY_GROUPS } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** One class: when it meets, its topic, who is in it, the invite link, and the way into its races. */
@Component({
	imports: [RouterLink, TPipe],
	templateUrl: './class-detail.component.html',
})
export class ClassDetailComponent {
	private readonly _classes = inject(ClassesService);
	private readonly _i18n = inject(I18nService);
	private readonly _id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
	protected readonly user = inject(AuthService).user;
	protected readonly classId = this._id;

	protected readonly item = signal<ClassItem | null>(null);
	protected readonly loading = signal(true);
	protected readonly failed = signal(false);
	protected readonly copied = signal(false);
	protected readonly owner = computed(() => !!this.item() && this.item()?.ownerUid === this.user()?.uid);
	protected readonly topic = computed(() => {
		const id = this.item()?.topic ?? 'mixed';
		const group = THEORY_GROUPS.find((item) => item.id === id);
		if (!group) return this._i18n.t('All topics');
		return langOf(this._i18n.language()) === 'ua' ? (group.labelUa ?? group.label) : group.label;
	});
	/** Who leads the class. */
	protected readonly creator = computed(() => {
		const item = this.item();
		if (!item) return null;
		const me = this.owner() ? this.user() : null;
		return { name: item.ownerName || me?.displayName || '', email: item.ownerEmail || me?.email?.toLowerCase() || '' };
	});
	protected readonly inviteLink = computed(() => (typeof location === 'undefined' ? '' : `${location.origin}/join/${this._id}`));
	/** Opens the mail app with the class already named, so a member can report abuse in one tap. */
	protected readonly reportHref = computed(() => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Report a class: ${this._id}`)}`);
	/** The next lesson from now, in this device's time zone; `null` when the class has no days or time. */
	protected readonly next = computed(() => {
		const item = this.item();
		return (item && upcomingLessons(item, new Date(), 1)[0]) || null;
	});

	constructor() {
		void this._load();
	}

	/** "Monday, 2 November" in the app language. */
	protected dateLabel(date: Date): string {
		const locale = environment.languages.find((item) => item.code === this._i18n.language())?.htmlLang ?? 'en';
		return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
	}

	protected days(item: ClassItem): string {
		return longDays(item, (text) => this._i18n.t(text));
	}

	protected async copyLink() {
		try {
			await navigator.clipboard.writeText(this.inviteLink());
			this.copied.set(true);
			setTimeout(() => this.copied.set(false), 2500);
		} catch {
			// the link is also shown, so it can be copied by hand
		}
	}

	private async _load() {
		try {
			this.item.set(await this._classes.get(this._id));
			this.failed.set(!this.item());
		} catch (error) {
			console.error('Could not open the class.', error);
			this.failed.set(true);
		} finally {
			this.loading.set(false);
		}
	}
}
