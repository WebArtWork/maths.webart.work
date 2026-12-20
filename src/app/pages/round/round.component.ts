import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProblemCardComponent } from '../../components/problem-card/problem-card.component';
import { AuthService } from '../../feature/auth/auth.service';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { ClassesService } from '../../feature/online/classes.service';
import { clock, DEFAULT_ROUND_SIZE, ROUND_SIZES } from '../../feature/online/online.const';
import { ClassItem, RoundItem, RoundResult } from '../../feature/online/online.interface';
import { roundProblems, standings } from '../../feature/online/round.util';
import { RoundsService } from '../../feature/online/rounds.service';
import { Problem } from '../../feature/practice/practice.interface';
import { PracticeService } from '../../feature/practice/practice.service';
import { Verdict } from '../../feature/practice/practice.util';
import { THEORY_GROUPS } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';

/** How often the page looks for a round the owner started or ended. */
const POLL_MS = 4000;

/**
 * A race. The owner opens a round: everybody gets the same problems, presses Start, and answers one after
 * the other. Most correct answers wins, then the shortest time from Start to the last answer. The ranking
 * updates while the round is open.
 */
@Component({
	imports: [ProblemCardComponent, RouterLink, TPipe],
	templateUrl: './round.component.html',
})
export class RoundComponent {
	private readonly _classes = inject(ClassesService);
	private readonly _rounds = inject(RoundsService);
	private readonly _practice = inject(PracticeService);
	private readonly _i18n = inject(I18nService);
	private readonly _destroy = inject(DestroyRef);
	private readonly _auth = inject(AuthService);
	private readonly _classId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

	protected readonly user = this._auth.user;
	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly sizes = ROUND_SIZES;
	protected readonly clock = clock;
	protected readonly classId = this._classId;

	protected readonly item = signal<ClassItem | null>(null);
	protected readonly round = signal<RoundItem | null>(null);
	protected readonly results = signal<RoundResult[]>([]);
	protected readonly loading = signal(true);
	protected readonly failed = signal(false);
	protected readonly busy = signal(false);
	protected readonly actionFailed = signal(false);
	/** The topic and the number of problems the owner is about to start a round with. */
	protected readonly scope = signal('mixed');
	protected readonly count = signal(DEFAULT_ROUND_SIZE);
	/** The current time, ticking once a second tenth while a player is racing, for the clock. */
	private readonly _now = signal(Date.now());

	protected readonly owner = computed(() => !!this.item() && this.item()?.ownerUid === this.user()?.uid);
	protected readonly rows = computed(() => standings(this.results()));
	protected readonly me = computed(() => this.results().find((result) => result.uid === this.user()?.uid) ?? null);
	/** `none`: no round yet. `ready`: a round is open and I have not started. `playing`, `done`: my race. `ended`: the owner ended it. */
	protected readonly phase = computed<'none' | 'ready' | 'playing' | 'done' | 'ended'>(() => {
		const round = this.round();
		if (!round) return 'none';
		if (round.status === 'finished') return 'ended';
		const me = this.me();
		if (!me) return 'ready';
		return me.finishedAt ? 'done' : 'playing';
	});
	private readonly _ids = computed(() => {
		const round = this.round();
		return round ? roundProblems(round.seed, round.scope, round.count) : [];
	});
	/** The problem I am on: problems come in the same order for everybody, so my answer count says where I am. */
	protected readonly problem = computed<Problem | null>(() => {
		const me = this.me();
		const id = me ? this._ids()[me.answered] : undefined;
		return id ? this._practice.build(id) : null;
	});
	protected readonly elapsed = computed(() => {
		const me = this.me();
		if (!me?.startedAt) return 0;
		return (me.finishedAt ?? new Date(this._now())).getTime() - me.startedAt.getTime();
	});
	protected readonly scopeName = computed(() => this._scopeName(this.round()?.scope ?? this.scope()));
	protected readonly topics = THEORY_GROUPS.map((group) => ({ id: group.id, en: group.label, ua: group.labelUa ?? group.label }));

	private _stop: (() => void) | null = null;
	private _watching = '';

	constructor() {
		afterNextRender(() => {
			void this._load();
			const poll = setInterval(() => void this._refresh(), POLL_MS);
			const tick = setInterval(() => this._now.set(Date.now()), 200);
			this._destroy.onDestroy(() => {
				clearInterval(poll);
				clearInterval(tick);
				this._stop?.();
			});
		});
	}

	protected topicName(id: string): string {
		return this._scopeName(id);
	}

	protected setScope(event: Event) {
		this.scope.set((event.target as HTMLSelectElement).value);
	}

	protected setCount(event: Event) {
		this.count.set(+(event.target as HTMLSelectElement).value);
	}

	/** Owner: opens a new round. */
	protected async open() {
		await this._act(async () => {
			const round = await this._rounds.start(this._classId, this.scope(), this.count());
			this.results.set([]);
			this.round.set(round);
			await this._watch(round);
		});
	}

	/** Owner: ends the round for everybody. */
	protected async end() {
		const round = this.round();
		if (!round) return;
		await this._act(async () => {
			await this._rounds.finish(this._classId, round.id);
			this.round.set({ ...round, status: 'finished', finishedAt: new Date() });
		});
	}

	/** Player: starts the clock. */
	protected async begin() {
		const round = this.round();
		if (!round) return;
		await this._act(() => this._rounds.begin(this._classId, round.id).then(() => undefined));
	}

	protected async answered(verdict: Verdict) {
		const round = this.round();
		const me = this.me();
		const problem = this.problem();
		if (!round || !me || !problem || this.busy()) return;
		this._practice.record(problem, verdict);
		await this._act(() => this._rounds.answer(this._classId, round.id, me, verdict.correct, me.answered + 1 >= round.count));
	}

	private async _act(work: () => Promise<void>) {
		if (this.busy()) return;
		this.busy.set(true);
		this.actionFailed.set(false);
		try {
			await work();
		} catch (error) {
			console.error('The round action failed.', error);
			this.actionFailed.set(true);
		} finally {
			this.busy.set(false);
		}
	}

	private async _load() {
		const user = await this._auth.whenReady();
		if (!user) {
			this.loading.set(false);
			return;
		}
		try {
			const item = await this._classes.get(this._classId);
			this.item.set(item);
			if (!item) {
				this.failed.set(true);
				return;
			}
			this.scope.set(item.topic);
			const round = await this._rounds.latest(this._classId);
			this.round.set(round);
			if (round) await this._watch(round);
		} catch (error) {
			console.error('Could not open the round.', error);
			this.failed.set(true);
		} finally {
			this.loading.set(false);
		}
	}

	/** Looks for a round the owner started, or for the end of the current one. */
	private async _refresh() {
		if (this.loading() || this.failed() || !this.user() || this.busy()) return;
		try {
			const latest = await this._rounds.latest(this._classId);
			const current = this.round();
			if (latest && (latest.id !== current?.id || latest.status !== current.status)) {
				this.round.set(latest);
				await this._watch(latest);
			}
		} catch (error) {
			console.warn('Could not check for a new round.', error);
		}
	}

	/** Listens to the results of a round; a finished round is read once, since nothing changes any more. */
	private async _watch(round: RoundItem) {
		if (this._watching === `${round.id}:${round.status}`) return;
		this._stop?.();
		this._stop = null;
		this._watching = `${round.id}:${round.status}`;
		if (round.status === 'finished') {
			this.results.set(await this._rounds.results(this._classId, round.id));
			return;
		}
		this._stop = await this._rounds.watch(
			this._classId,
			round.id,
			(results) => this.results.set(results),
			(error) => {
				console.error('Lost the live ranking.', error);
				this.actionFailed.set(true);
			},
		);
	}

	private _scopeName(id: string): string {
		if (id === 'mixed') return this._i18n.t('All topics');
		const group = THEORY_GROUPS.find((item) => item.id === id);
		if (!group) return id;
		return this.lang() === 'ua' ? (group.labelUa ?? group.label) : group.label;
	}
}
