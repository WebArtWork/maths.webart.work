import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../components/icon/icon.component';
import { AuthService } from '../../feature/auth/auth.service';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { ClassesService } from '../../feature/online/classes.service';
import { shortDays } from '../../feature/online/online.const';
import { ClassItem } from '../../feature/online/online.interface';
import { RoundsService } from '../../feature/online/rounds.service';

/** Classes and tournaments checked for a race under way. */
const CHECKED = 12;

/** Online: the World, tournaments and classes. A race under way is marked, so you can jump in. */
@Component({
	imports: [IconComponent, RouterLink, TPipe],
	templateUrl: './online.component.html',
})
export class OnlineComponent {
	private readonly _classes = inject(ClassesService);
	private readonly _rounds = inject(RoundsService);
	private readonly _i18n = inject(I18nService);
	private readonly _auth = inject(AuthService);
	protected readonly user = this._auth.user;

	protected readonly loading = signal(true);
	protected readonly failed = signal(false);
	protected readonly items = signal<ClassItem[]>([]);
	/** Ids of the classes and tournaments with a race under way. */
	protected readonly racing = signal<string[]>([]);
	protected readonly groups = computed(() => this.items().filter((item) => item.kind === 'class'));
	protected readonly tournaments = computed(() => this.items().filter((item) => item.kind === 'tournament'));
	/** The one whose Delete was tapped once; a second tap deletes it. */
	protected readonly confirmDelete = signal<string | null>(null);
	protected readonly deleting = signal<string | null>(null);

	constructor() {
		afterNextRender(() => void this._load());
	}

	protected days(item: ClassItem): string {
		return shortDays(item, (text) => this._i18n.t(text));
	}

	protected async remove(item: ClassItem) {
		if (this.deleting()) return;
		if (this.confirmDelete() !== item.id) {
			this.confirmDelete.set(item.id);
			return;
		}
		this.confirmDelete.set(null);
		this.deleting.set(item.id);
		try {
			await this._classes.remove(item.id);
			this.items.update((list) => list.filter((other) => other.id !== item.id));
		} catch (error) {
			console.error('Could not delete.', error);
			this.failed.set(true);
		} finally {
			this.deleting.set(null);
		}
	}

	private async _load() {
		const user = await this._auth.whenReady();
		if (!user) {
			this.loading.set(false);
			return;
		}
		try {
			const items = await this._classes.list();
			this.items.set(items);
			const latest = await Promise.all(items.slice(0, CHECKED).map((item) => this._rounds.latest(item.id).catch(() => null)));
			this.racing.set(items.slice(0, CHECKED).filter((_, index) => latest[index]?.status === 'open').map((item) => item.id));
		} catch (error) {
			console.error('Could not load classes and tournaments.', error);
			this.failed.set(true);
		} finally {
			this.loading.set(false);
		}
	}
}
