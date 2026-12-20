import { afterNextRender, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../feature/auth/auth.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { ClassesService } from '../../feature/online/classes.service';
import { ClassItem } from '../../feature/online/online.interface';

/**
 * An invite link, `/join/{id}`, for a class or a tournament. Members already in it go straight there;
 * anyone else signed in sees what it is and joins with one tap.
 */
@Component({
	imports: [RouterLink, TPipe],
	templateUrl: './join.component.html',
})
export class JoinComponent {
	private readonly _classes = inject(ClassesService);
	private readonly _auth = inject(AuthService);
	private readonly _router = inject(Router);
	private readonly _id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

	protected readonly user = this._auth.user;
	protected readonly item = signal<ClassItem | null>(null);
	protected readonly loading = signal(true);
	/** It does not exist, or its link was turned off. */
	protected readonly missing = signal(false);
	protected readonly joining = signal(false);
	protected readonly failed = signal(false);
	protected readonly next = `/join/${this._id}`;

	constructor() {
		afterNextRender(() => void this._load());
	}

	protected async join() {
		const item = this.item();
		if (!item || this.joining()) return;
		this.joining.set(true);
		this.failed.set(false);
		try {
			await this._classes.join(item);
			await this._open(item);
		} catch (error) {
			console.error('Could not join.', error);
			this.failed.set(true);
		} finally {
			this.joining.set(false);
		}
	}

	private _open(item: ClassItem) {
		return this._router.navigate([item.kind === 'class' ? '/class' : '/round', item.id], { replaceUrl: true });
	}

	private async _load() {
		const user = await this._auth.whenReady();
		if (!user) {
			this.loading.set(false);
			return;
		}
		try {
			const item = await this._classes.get(this._id);
			if (!item) {
				this.missing.set(true);
				return;
			}
			if (item.ownerUid === user.uid || item.memberUids.includes(user.uid)) {
				await this._open(item);
				return;
			}
			this.item.set(item);
		} catch (error) {
			// the rules refuse a class whose link is off, the same as one that is gone
			console.error('Could not open the invitation.', error);
			this.missing.set(true);
		} finally {
			this.loading.set(false);
		}
	}
}
