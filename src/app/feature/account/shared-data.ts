import type { DocumentReference, Firestore } from 'firebase/firestore';

/** The apps on EduDB a user can write to (`edudb_apps/{app}/reports`). Add a new app here too. */
const REPORT_APPS = [
	'astronomy',
	'biology',
	'business',
	'chemistry',
	'chess',
	'coder',
	'cooking',
	'english',
	'french',
	'geography',
	'german',
	'history',
	'informatics',
	'maths',
	'mechanics',
	'medicine',
	'physics',
	'polish',
	'realestate',
	'spanish',
	'trainup',
	'ukrainian',
	'ukrainian-literature',
];
/** Classes and tournaments with timed rounds: Maths has its own collection. */
const CLASS_COLLECTIONS = ['maths_classes', 'edu_classes'];
/** One document per user on EduDB: the private details, the public name and photo, the request to teach. */
const EDUDB_DOCS = ['edudb_profiles', 'edudb_users', 'edudb_teacherRequests'];
/** Firestore allows 500 writes per batch. */
const BATCH_SIZE = 400;

/**
 * Deletes what the shared account keeps outside `users/{uid}`: messages, classes, race results and the EduDB
 * profile. Every app shares the account, and nobody can delete the rest once the sign-in is gone. Running it
 * again after a failure carries on. `email` is the user's verified email: classes invite by it. The same file is in every app. Rules: firestore.rules of the learning workspace.
 */
export async function deleteSharedData(db: Firestore, uid: string, email?: string): Promise<void> {
	const { arrayRemove, collection, deleteDoc, doc, getDoc, getDocs, query, updateDoc, where, writeBatch } =
		await import('firebase/firestore');
	const remove = async (docs: { ref: DocumentReference }[]) => {
		for (let i = 0; i < docs.length; i += BATCH_SIZE) {
			const batch = writeBatch(db);
			for (const item of docs.slice(i, i + BATCH_SIZE)) batch.delete(item.ref);
			await batch.commit();
		}
	};
	// Firestore does not delete the messages with their parent, so they go first
	const removeWithMessages = async (parents: { ref: DocumentReference }[]) => {
		for (const parent of parents) await remove((await getDocs(collection(parent.ref, 'messages'))).docs);
		await remove(parents);
	};

	await Promise.all(
		REPORT_APPS.map(async (app) =>
			removeWithMessages(
				(await getDocs(query(collection(db, 'edudb_apps', app, 'reports'), where('uid', '==', uid)))).docs,
			),
		),
	);
	await removeWithMessages(
		(await getDocs(query(collection(db, 'edudb_conversations'), where('ownerId', '==', uid)))).docs,
	);

	for (const name of CLASS_COLLECTIONS) {
		const classes = collection(db, name);
		for (const item of (await getDocs(query(classes, where('ownerUid', '==', uid)))).docs) {
			const rounds = (await getDocs(collection(item.ref, 'rounds'))).docs;
			for (const round of rounds) await remove((await getDocs(collection(round.ref, 'results'))).docs);
			await remove(rounds);
			await deleteDoc(item.ref);
		}
		const joined = (await getDocs(query(classes, where('memberUids', 'array-contains', uid)))).docs;
		const invited = email
			? (await getDocs(query(classes, where('emails', 'array-contains', email)))).docs
			: [];
		for (const item of [...joined, ...invited]) {
			const rounds = (await getDocs(collection(item.ref, 'rounds'))).docs;
			await remove(rounds.map((round) => ({ ref: doc(round.ref, 'results', uid) })));
		}
		// last: only a member can read the rounds
		for (const item of joined) await updateDoc(item.ref, { memberUids: arrayRemove(uid) });
		for (const item of invited) {
			// their own class is deleted above
			if (item.data()['ownerUid'] !== uid) await updateDoc(item.ref, { emails: arrayRemove(email) });
		}
	}

	// public pages: a teacher, and the people who answer messages about an app
	await remove((await getDocs(query(collection(db, 'edudb_teachers'), where('uid', '==', uid)))).docs);
	const own = [
		...REPORT_APPS.map((app) => doc(db, 'edudb_apps', app, 'people', uid)),
		...EDUDB_DOCS.map((name) => doc(db, name, uid)),
	];
	await Promise.all(
		own.map(async (ref) => {
			if ((await getDoc(ref)).exists()) await deleteDoc(ref);
		}),
	);
}
