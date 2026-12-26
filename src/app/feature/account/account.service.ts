import { inject, Service } from '@angular/core';
import type { User } from 'firebase/auth';
import { FirebaseService } from '../firebase/firebase.service';
import { deleteSharedData } from './shared-data';

/** Subcollections of `users/{uid}`; see firestore.rules. */
const USER_COLLECTIONS = ['progress'];
/** Firestore allows 500 writes per batch. */
const BATCH_SIZE = 400;

/** `users/{uid}` in Firestore. Rules: firestore.rules. */
@Service()
export class AccountService {
	private readonly _firebase = inject(FirebaseService);

	/**
	 * Keeps the signed-in user's name, email and photo on their profile document.
	 * Never blocks or fails sign-in: the profile page reads from the Auth user itself.
	 */
	async saveIdentity(user: User): Promise<void> {
		try {
			const db = await this._firebase.firestore();
			if (!db) return;

			const { doc, getDoc, serverTimestamp, setDoc, updateDoc } =
				await import('firebase/firestore');
			const ref = doc(db, 'users', user.uid);
			const identity = {
				displayName: user.displayName ?? '',
				email: user.email ?? '',
				photoUrl: user.photoURL ?? '',
			};

			if ((await getDoc(ref)).exists()) {
				await updateDoc(ref, { ...identity, updatedAt: serverTimestamp() });
			} else {
				await setDoc(ref, {
					...identity,
					createdAt: serverTimestamp(),
					updatedAt: serverTimestamp(),
				});
			}
		} catch (error) {
			console.error('Could not save the profile document.', error);
		}
	}

	/** Deletes everything stored for the user, in this app and in every other app of the shared account. */
	async deleteData(uid: string): Promise<void> {
		const db = await this._firebase.firestore();
		if (!db) throw new Error('Firestore is only available in the browser.');

		const { collection, deleteDoc, doc, getDocs, writeBatch } = await import('firebase/firestore');
		const groups = USER_COLLECTIONS.map((name) => collection(db, 'users', uid, name));
		const remove = async (
			docs: { ref: Parameters<ReturnType<typeof writeBatch>['delete']>[0] }[],
		) => {
			for (let i = 0; i < docs.length; i += BATCH_SIZE) {
				const batch = writeBatch(db);
				for (const item of docs.slice(i, i + BATCH_SIZE)) batch.delete(item.ref);
				await batch.commit();
			}
		};
		for (const source of groups) await remove((await getDocs(source)).docs);
		const user = (await this._firebase.auth())?.currentUser;
		// the rules compare it as it is, and classes keep it in lower case
		const email = user?.emailVerified && user.email === user.email?.toLowerCase() ? user.email : null;
		await deleteSharedData(db, uid, email ?? undefined);
		await deleteDoc(doc(db, 'users', uid));
	}
}
