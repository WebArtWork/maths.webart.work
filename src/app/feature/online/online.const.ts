import { ClassItem } from './online.interface';

/** English names, Monday first; translated when shown. */
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DURATIONS = [30, 45, 60, 90, 120];
/** How many problems a round can have. */
export const ROUND_SIZES = [5, 10, 15, 20, 30];
export const DEFAULT_ROUND_SIZE = 10;

/**
 * The next `count` lessons that have not finished yet, soonest first, in the device's time zone.
 * A lesson in progress still counts, so the first one can be "now".
 */
export function upcomingLessons(item: Pick<ClassItem, 'days' | 'time' | 'duration'>, now: Date, count: number): Date[] {
	const [hours, minutes] = item.time.split(':').map(Number);
	if (!item.days.length || Number.isNaN(hours) || Number.isNaN(minutes)) return [];

	const lessons: Date[] = [];
	// a weekly class is always found within 8 days (the extra day covers a lesson in progress)
	for (let offset = 0; offset < 8 + 7 * count && lessons.length < count; offset++) {
		const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
		if (!item.days.includes((day.getDay() + 6) % 7)) continue;
		const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
		if (start.getTime() + item.duration * 60_000 > now.getTime()) lessons.push(start);
	}
	return lessons;
}

type Translate = (text: string) => string;

/** "Mon, Wed" for the list. */
export const shortDays = (item: Pick<ClassItem, 'days'>, t: Translate) => item.days.map((day) => t(WEEKDAYS_SHORT[day] ?? '')).join(', ');

/** "Monday, Wednesday" for the class page. */
export const longDays = (item: Pick<ClassItem, 'days'>, t: Translate) => item.days.map((day) => t(WEEKDAYS[day] ?? '')).join(', ');

/** `m:ss` for a time in milliseconds, or `h:mm:ss` from an hour. */
export function clock(ms: number): string {
	const total = Math.max(0, Math.round(ms / 1000));
	const seconds = String(total % 60).padStart(2, '0');
	const minutes = Math.floor(total / 60) % 60;
	const hours = Math.floor(total / 3600);
	return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}
