import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, PLATFORM_ID, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { Problem } from '../../feature/practice/practice.interface';
import { PracticeService } from '../../feature/practice/practice.service';
import { answerText, check, Verdict } from '../../feature/practice/practice.util';
import { TheoryProgressService } from '../../feature/theory/theory-progress.service';
import { THEORY_GROUPS, THEORY_INDEX } from '../../feature/theory/theory.catalog';
import { langOf } from '../../feature/theory/theory.util';
import { isSolved, loadProgress, saveProgress, solvedCount, withSolved, WorldProgress } from '../../feature/world/world.progress';
import { problemFor } from '../../feature/world/world.practice';
import type { Station, WalkMode, WorldBoard, WorldRoom, WorldScene } from '@wawjs/edu-world';

const THEORY_SLUGS = THEORY_INDEX.map((theory) => theory.slug);

/** What the world colours: the lecterns of read theories and the tables that were solved. */
const worldState = (studied: Record<string, boolean>, progress: WorldProgress) => ({
	lecterns: studied,
	tables: Object.fromEntries(THEORY_SLUGS.map((slug) => [slug, isSolved(progress, slug)])),
});

/** The 3D world: a walkable hall with a room for each topic, a lectern and a practice table for each theory. */
@Component({
	imports: [RouterLink, TPipe],
	templateUrl: './world.component.html',
})
export class WorldComponent {
	private readonly _i18n = inject(I18nService);
	private readonly _practice = inject(PracticeService);
	private readonly _studied = inject(TheoryProgressService).studied;
	private readonly _injector = inject(Injector);
	private readonly _isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly _host = viewChild.required<ElementRef<HTMLElement>>('host');
	private readonly _answer = viewChild<ElementRef<HTMLInputElement>>('answer');
	private _scene: WorldScene | null = null;
	/** The pad buttons held right now, by name. */
	private readonly _pad = new Set<string>();

	protected readonly lang = computed(() => langOf(this._i18n.language()));
	protected readonly count = THEORY_INDEX.length;
	protected readonly loading = signal(true);
	protected readonly failed = signal(false);
	protected readonly mode = signal<WalkMode>('paused');
	/** The room the visitor stands in, or null in the entrance hall. */
	protected readonly roomId = signal<string | null>(null);
	/** The lectern or table the visitor stands next to. */
	protected readonly near = signal<Station | null>(null);
	/** The lectern or table that is open in the page. */
	protected readonly open = signal<Station | null>(null);
	protected readonly touch = signal(false);
	protected readonly progress = signal<WorldProgress>({ solved: {} });

	/** The rooms in the active language. */
	protected readonly rooms = computed<WorldRoom[]>(() => {
		const lang = this.lang();
		return THEORY_GROUPS.map((group) => ({
			id: group.id,
			title: lang === 'ua' ? (group.labelUa ?? group.label) : group.label,
			items: THEORY_INDEX.filter((theory) => theory.n >= group.from && theory.n <= group.to).map((theory) => ({
				id: theory.slug,
				n: theory.n,
				title: theory.title[lang],
			})),
		}));
	});
	protected readonly studiedCount = computed(() => THEORY_SLUGS.filter((slug) => this._studied()[slug]).length);
	protected readonly solvedTables = computed(() => solvedCount(this.progress(), THEORY_SLUGS));
	protected readonly board = computed<WorldBoard>(() => ({
		title: this._i18n.t('Maths World'),
		rows: [
			{ label: this._i18n.t('Theories studied'), done: this.studiedCount(), total: this.count },
			{ label: this._i18n.t('Practice tables solved'), done: this.solvedTables(), total: this.count },
		],
		hint: [
			this._i18n.t('Walk through a door to enter a room.'),
			this._i18n.t('At a lectern, read the theory. At a table, solve a problem.'),
		],
	}));
	protected readonly roomTitle = computed(() => this.rooms().find((room) => room.id === this.roomId())?.title ?? this._i18n.t('Entrance hall'));

	/** What the open station is about. */
	protected readonly openTheory = computed(() => {
		const station = this.open();
		return station ? (THEORY_INDEX.find((theory) => theory.slug === station.id) ?? null) : null;
	});
	protected readonly nearTheory = computed(() => {
		const station = this.near();
		return station ? (THEORY_INDEX.find((theory) => theory.slug === station.id) ?? null) : null;
	});
	protected readonly openSolved = computed(() => {
		const station = this.open();
		return !!station && isSolved(this.progress(), station.id);
	});

	// the problem at the open table
	protected readonly problem = signal<Problem | null>(null);
	protected readonly typed = signal('');
	protected readonly chosen = signal<number[]>([]);
	protected readonly verdict = signal<Verdict | null>(null);
	protected readonly unreadable = signal(false);
	protected readonly correctText = computed(() => {
		const problem = this.problem();
		return problem ? answerText(problem) : '';
	});

	constructor() {
		const destroyRef = inject(DestroyRef);
		afterNextRender(() => {
			this.progress.set(loadProgress());
			this.touch.set(window.matchMedia('(pointer: coarse)').matches);
			void this._start();
		});
		// the signs, the board and the colours follow the language and the progress
		effect(() => {
			const rooms = this.rooms();
			const board = this.board();
			const progress = this.progress();
			const studied = this._studied();
			untracked(() => {
				this._scene?.setRooms(rooms);
				this._scene?.setBoard(board);
				this._scene?.setState(worldState(studied, progress));
			});
		});
		destroyRef.onDestroy(() => {
			this._scene?.dispose();
			this._scene = null;
		});
	}

	private async _start() {
		if (!this._isBrowser) return;
		try {
			const { createWorld } = await import('@wawjs/edu-world');
			const scene = await createWorld(this._host().nativeElement, {
				rooms: this.rooms(),
				board: this.board(),
				reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
				onMode: (mode) => this.mode.set(mode),
				onRoom: (id) => this.roomId.set(id),
				onNear: (station) => this.near.set(station),
				onUse: (station) => this._openStation(station),
			});
			// the page may have been left while the scene loaded
			if (!this._host().nativeElement.isConnected) {
				scene.dispose();
				return;
			}
			this._scene = scene;
			scene.setState(worldState(this._studied(), this.progress()));
			this.loading.set(false);
		} catch {
			this.loading.set(false);
			this.failed.set(true);
		}
	}

	protected enter() {
		this._scene?.enter();
	}

	protected pause() {
		this._scene?.pause();
	}

	/** The page's button for E: uses the station the visitor stands next to. */
	protected use() {
		const station = this.near();
		if (!station) return;
		this._scene?.pause();
		this._openStation(station);
	}

	private _openStation(station: Station) {
		this.open.set(station);
		if (station.kind === 'table') this._loadProblem();
	}

	/** Closes the open station; `resume` walks on, which needs a click or tap to be allowed. */
	protected close(resume: boolean) {
		this.open.set(null);
		this.problem.set(null);
		if (resume) this._scene?.enter();
	}

	protected padPress(name: 'forward' | 'back' | 'left' | 'right', down: boolean) {
		if (down) this._pad.add(name);
		else this._pad.delete(name);
		this._scene?.setPad(Number(this._pad.has('forward')) - Number(this._pad.has('back')), Number(this._pad.has('right')) - Number(this._pad.has('left')));
	}

	// ---------- the practice table

	protected toggle(index: number) {
		if (this.verdict()) return;
		const problem = this.problem()!;
		if (problem.kind === 'choice') this.chosen.set([index]);
		else this.chosen.update((list) => (list.includes(index) ? list.filter((item) => item !== index) : [...list, index]));
	}

	protected onType(event: Event) {
		this.typed.set((event.target as HTMLInputElement).value);
		this.unreadable.set(false);
	}

	protected submit() {
		const problem = this.problem();
		const station = this.open();
		if (!problem || !station || this.verdict()) return;
		const input = problem.kind === 'number' || problem.kind === 'roots' ? this.typed() : this.chosen();
		const verdict = check(problem, input);
		if (verdict.unreadable) {
			this.unreadable.set(true);
			return;
		}
		this._practice.record(problem, verdict, false);
		if (verdict.correct) {
			const next = withSolved(this.progress(), station.id);
			this.progress.set(next);
			saveProgress(next);
		}
		this.verdict.set(verdict);
	}

	protected next() {
		this._loadProblem();
	}

	private _loadProblem() {
		const theory = this.openTheory();
		const previous = this.problem()?.template;
		this.verdict.set(null);
		this.typed.set('');
		this.chosen.set([]);
		this.unreadable.set(false);
		this.problem.set(theory ? problemFor(this._practice, theory.n, previous) : null);
		afterNextRender(() => this._answer()?.nativeElement.focus(), { injector: this._injector });
	}
}
