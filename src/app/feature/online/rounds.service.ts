import { inject, Service } from '@angular/core';
import { RoundResult } from '@wawjs/edu-practice';
import { AuthService } from '../auth/auth.service';
import { FirebaseService } from '../firebase/firebase.service';
import { CLASSES } from './classes.service';
import { RoundItem } from './online.interface';

const MAX_RESULTS = 300;
/** Rounds read when looking back: the newest ones. */
const MAX_ROUNDS = 30;

/** A Firestore timestamp as a date; `null` while a server timestamp is still pending. */
const toDate = (value: unknown): Date | null => (value as { toDate?: () => Date } | null | undefined)?.toDate?.() ?? null;

/**
 * The races of a class: `maths_classes/{classId}/rounds/{roundId}` with a `results/{uid}` for every player.
 * The ranking listens to the results while a round is open. Rules: firestore.rules.
 */
@Service()
export class RoundsService {
	private readonly _firebase = inject(FirebaseService);
	private readonly _auth = inject(AuthService);

	/** The newest round, or `null` before the first one. */
	async latest(classId: string): Promise<RoundItem | null> {
		const { db } = await this._context();
		const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore');
		const snapshot = await getDocs(query(collection(db, CLASSES, classId, 'rounds'), orderBy('createdAt', 'desc'), limit(1)));
		const found = snapshot.docs[0];
		return found ? this._toRound(found.id, found.data()) : null;
	}

	/** The class's finished rounds, newest first. */
	async finished(classId: string): Promise<RoundItem[]> {
		const { db } = await this._context();
		const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore');
		const snapshot = await getDocs(query(collection(db, CLASSES, classId, 'rounds'), orderBy('createdAt', 'desc'), limit(MAX_ROUNDS)));
		return snapshot.docs.map((item) => this._toRound(item.id, item.data())).filter((round) => round.status === 'finished');
	}

	/** Owner only. The seed makes the problems the same for everybody. */
	async start(classId: string, scope: string, count: number): Promise<RoundItem> {
		const { db } = await this._context();
		const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');
		const seed = Math.floor(Math.random() * 1_000_000_000);
		const ref = await addDoc(collection(db, CLASSES, classId, 'rounds'), { status: 'open', scope, count, seed, createdAt: serverTimestamp() });
		return { id: ref.id, status: 'open', scope, count, seed, createdAt: new Date(), finishedAt: null };
	}

	/** Owner only: ends the round. The results stay readable. */
	async finish(classId: string, roundId: string): Promise<void> {
		const { db } = await this._context();
		const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore');
		await updateDoc(doc(db, CLASSES, classId, 'rounds', roundId), { status: 'finished', finishedAt: serverTimestamp() });
	}

	async results(classId: string, roundId: string): Promise<RoundResult[]> {
		const { db } = await this._context();
		const { collection, getDocs, limit, query } = await import('firebase/firestore');
		const snapshot = await getDocs(query(collection(db, CLASSES, classId, 'rounds', roundId, 'results'), limit(MAX_RESULTS)));
		return snapshot.docs.map((item) => this._toResult(item.id, item.data()));
	}

	/**
	 * Calls `next` with the results now and whenever one changes. Returns the function that stops listening.
	 * Writes made on this device show at once, with the server time they are waiting for estimated.
	 */
	async watch(classId: string, roundId: string, next: (results: RoundResult[]) => void, failed: (error: unknown) => void): Promise<() => void> {
		const { db } = await this._context();
		const { collection, limit, onSnapshot, query } = await import('firebase/firestore');
		return onSnapshot(
			query(collection(db, CLASSES, classId, 'rounds', roundId, 'results'), limit(MAX_RESULTS)),
			(snapshot) => next(snapshot.docs.map((item) => this._toResult(item.id, item.data({ serverTimestamps: 'estimate' })))),
			failed,
		);
	}

	/** The signed-in user presses Start: their clock starts on the server. Returns their (empty) result. */
	async begin(classId: string, roundId: string): Promise<RoundResult> {
		const { db, uid, name } = await this._context();
		const { doc, getDoc, serverTimestamp, setDoc } = await import('firebase/firestore');
		const ref = doc(db, CLASSES, classId, 'rounds', roundId, 'results', uid);
		const existing = await getDoc(ref);
		if (existing.exists()) return this._toResult(uid, existing.data());
		await setDoc(ref, { uid, name, startedAt: serverTimestamp(), correct: 0, answered: 0, finishedAt: null, updatedAt: serverTimestamp() });
		return { uid, name, answered: 0, correct: 0, startedAt: new Date(), finishedAt: null };
	}

	/** One more answer. `last` stops the clock: the rules accept it only as the round's final answer. */
	async answer(classId: string, roundId: string, previous: RoundResult, correct: boolean, last: boolean): Promise<void> {
		const { db, uid } = await this._context();
		const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore');
		await updateDoc(doc(db, CLASSES, classId, 'rounds', roundId, 'results', uid), {
			answered: previous.answered + 1,
			correct: previous.correct + (correct ? 1 : 0),
			...(last ? { finishedAt: serverTimestamp() } : {}),
			updatedAt: serverTimestamp(),
		});
	}

	private async _context() {
		const user = await this._auth.whenReady();
		const db = await this._firebase.firestore();
		if (!user || !db) throw new Error('Sign in to use rounds.');
		return { db, uid: user.uid, name: (user.displayName ?? '').slice(0, 200) || 'Player' };
	}

	private _toRound(id: string, data: Record<string, unknown>): RoundItem {
		return {
			id,
			status: data['status'] === 'finished' ? 'finished' : 'open',
			scope: String(data['scope'] ?? 'mixed'),
			count: Number(data['count'] ?? 10),
			seed: Number(data['seed'] ?? 0),
			createdAt: toDate(data['createdAt']),
			finishedAt: toDate(data['finishedAt']),
		};
	}

	private _toResult(uid: string, data: Record<string, unknown>): RoundResult {
		return {
			uid,
			name: String(data['name'] ?? ''),
			answered: Number(data['answered'] ?? 0),
			correct: Number(data['correct'] ?? 0),
			startedAt: toDate(data['startedAt']),
			finishedAt: toDate(data['finishedAt']),
		};
	}
}
