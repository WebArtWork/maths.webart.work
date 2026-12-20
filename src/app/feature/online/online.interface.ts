/** What the class form edits, and what is saved in `maths_classes/{id}`. */
export interface ClassInput {
	title: string;
	/** Meets on set days and at a set time. Off: no schedule, the owner starts a round whenever they like. */
	weekly: boolean;
	/** Meeting days, Monday = 0 to Sunday = 6. Empty when not weekly. */
	days: number[];
	/** Local start time, 24h, e.g. `17:00`. Empty when not weekly. */
	time: string;
	/** Minutes. */
	duration: number;
	/** The topic the class works on: a topic id from the theory groups, or `mixed`. */
	topic: string;
	/** Class mates by email, lower case. They see the class once they sign in with this verified email. */
	emails: string[];
	/** Anyone signed in who has the link can join. */
	joinByLink: boolean;
}

/** `class` meets as a group; `tournament` is a one-off race with no schedule. Both run rounds. */
export type ClassKind = 'class' | 'tournament';

/** A class or tournament as stored in Firestore. */
export interface ClassItem extends ClassInput {
	id: string;
	kind: ClassKind;
	ownerUid: string;
	/** The creator's name and email, copied when saved so members can see who leads. */
	ownerName: string;
	ownerEmail: string;
	/** Members who joined with the link, by uid. */
	memberUids: string[];
	createdAt: Date | null;
}

/** What creating a tournament saves besides the defaults of a class. */
export interface TournamentInput {
	title: string;
	topic: string;
}

/**
 * `maths_classes/{classId}/rounds/{roundId}`: one race. Everybody gets the same problems, which are
 * rebuilt from `seed`, `scope` and `count` (see round.util.ts), so nothing else needs saving.
 */
export interface RoundItem {
	id: string;
	/** `finished` once the owner ends it; the results stay readable. */
	status: 'open' | 'finished';
	/** A topic id from the theory groups, or `mixed`. */
	scope: string;
	count: number;
	seed: number;
	createdAt: Date | null;
	finishedAt: Date | null;
}

/**
 * `.../rounds/{roundId}/results/{uid}`: how one player is doing. Created when they press Start, updated
 * after each answer, finished with the last one. Their time is `finishedAt - startedAt`, both set by the server.
 */
export interface RoundResult {
	uid: string;
	name: string;
	answered: number;
	correct: number;
	startedAt: Date | null;
	finishedAt: Date | null;
}

/** One line of the ranking. */
export interface StandingRow extends RoundResult {
	/** Milliseconds from Start to the last answer; `null` while the player is still going. */
	timeMs: number | null;
	rank: number;
}
