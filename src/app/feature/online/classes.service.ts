import { inject, Service } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { FirebaseService } from '../firebase/firebase.service';
import { ClassInput, ClassItem, TournamentInput } from './online.interface';

const MAX_LIST = 100;
/** Firestore takes at most 500 writes per batch. */
const BATCH_SIZE = 400;
export const CLASSES = 'maths_classes';

/** The classes and tournaments the signed-in user owns, joined or was invited to: `maths_classes/{id}`. Rules: firestore.rules. */
@Service()
export class ClassesService {
	private readonly _firebase = inject(FirebaseService);
	private readonly _auth = inject(AuthService);

	/** Classes and tournaments you own or play in, newest first. */
	async list(): Promise<ClassItem[]> {
		const { db, uid, email } = await this._context();
		const { collection, getDocs, limit, or, query, where } = await import('firebase/firestore');
		const classes = collection(db, CLASSES);
		const owned = where('ownerUid', '==', uid);
		// members added by uid are a query of their own: one array-contains per query
		const [byEmail, byUid] = await Promise.all([
			getDocs(email ? query(classes, or(owned, where('emails', 'array-contains', email)), limit(MAX_LIST)) : query(classes, owned, limit(MAX_LIST))),
			getDocs(query(classes, where('memberUids', 'array-contains', uid), limit(MAX_LIST))),
		]);
		const found = new Map([...byEmail.docs, ...byUid.docs].map((doc) => [doc.id, this._toClass(doc.id, doc.data())]));
		return [...found.values()].sort((a, b) => (b.createdAt?.getTime() ?? Infinity) - (a.createdAt?.getTime() ?? Infinity));
	}

	async get(id: string): Promise<ClassItem | null> {
		const { db } = await this._context();
		const { doc, getDoc } = await import('firebase/firestore');
		const snapshot = await getDoc(doc(db, CLASSES, id));
		return snapshot.exists() ? this._toClass(snapshot.id, snapshot.data()) : null;
	}

	/** Returns the id of the new class. */
	async create(input: ClassInput, kind: 'class' | 'tournament' = 'class'): Promise<string> {
		const { db, uid, owner } = await this._context();
		const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');
		const ref = await addDoc(collection(db, CLASSES), {
			...input,
			kind,
			memberUids: [],
			ownerUid: uid,
			...owner,
			createdAt: serverTimestamp(),
			updatedAt: serverTimestamp(),
		});
		return ref.id;
	}

	/** A tournament: no schedule, anyone with the link can join. Returns its id. */
	async createTournament(input: TournamentInput): Promise<string> {
		return this.create({ title: input.title, topic: input.topic, weekly: false, days: [], time: '', duration: 60, emails: [], joinByLink: true }, 'tournament');
	}

	/** Joins with the invite link: adds only yourself to the members. */
	async join(item: ClassItem): Promise<void> {
		const { db, uid } = await this._context();
		if (item.ownerUid === uid || item.memberUids.includes(uid)) return;
		const { arrayUnion, doc, updateDoc } = await import('firebase/firestore');
		// added to the list as it is on the server: somebody else may have joined since the page loaded
		await updateDoc(doc(db, CLASSES, item.id), { memberUids: arrayUnion(uid) });
	}

	/** Only the owner saves, so this also refreshes the creator's name and email on the class. */
	async update(id: string, input: ClassInput): Promise<void> {
		const { db, owner } = await this._context();
		const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore');
		await updateDoc(doc(db, CLASSES, id), { ...input, ...owner, updatedAt: serverTimestamp() });
	}

	/** Deletes a class the user owns, with its rounds and their results: Firestore keeps subcollections, so they go first. */
	async remove(id: string): Promise<void> {
		const { db } = await this._context();
		const { collection, doc, getDocs, writeBatch } = await import('firebase/firestore');
		const rounds = (await getDocs(collection(db, CLASSES, id, 'rounds'))).docs;
		const results = (await Promise.all(rounds.map((round) => getDocs(collection(round.ref, 'results'))))).flatMap((snapshot) => snapshot.docs);
		const refs = [...results.map((item) => item.ref), ...rounds.map((item) => item.ref)];
		for (let i = 0; i < refs.length; i += BATCH_SIZE) {
			const batch = writeBatch(db);
			for (const ref of refs.slice(i, i + BATCH_SIZE)) batch.delete(ref);
			await batch.commit();
		}
		// the class last, so the rules can still read it while its rounds are removed
		const batch = writeBatch(db);
		batch.delete(doc(db, CLASSES, id));
		await batch.commit();
	}

	private async _context() {
		const user = await this._auth.whenReady();
		const db = await this._firebase.firestore();
		if (!user || !db) throw new Error('Sign in to use classes.');
		// the rules only match invitations to a verified email
		const email = user.emailVerified ? user.email?.toLowerCase() : undefined;
		const owner = { ownerName: (user.displayName ?? '').slice(0, 200), ownerEmail: user.email?.toLowerCase() ?? '' };
		return { db, uid: user.uid, email, owner };
	}

	private _toClass(id: string, data: Record<string, unknown>): ClassItem {
		const createdAt = data['createdAt'] as { toDate?: () => Date } | null | undefined;
		return {
			id,
			ownerUid: String(data['ownerUid'] ?? ''),
			ownerName: String(data['ownerName'] ?? ''),
			ownerEmail: String(data['ownerEmail'] ?? ''),
			title: String(data['title'] ?? ''),
			weekly: data['weekly'] === true,
			days: Array.isArray(data['days']) ? (data['days'] as number[]) : [],
			time: String(data['time'] ?? ''),
			duration: Number(data['duration'] ?? 60),
			topic: String(data['topic'] ?? 'mixed'),
			emails: Array.isArray(data['emails']) ? (data['emails'] as string[]) : [],
			kind: data['kind'] === 'tournament' ? 'tournament' : 'class',
			memberUids: Array.isArray(data['memberUids']) ? (data['memberUids'] as string[]) : [],
			joinByLink: data['joinByLink'] === true,
			createdAt: createdAt?.toDate?.() ?? null,
		};
	}
}
