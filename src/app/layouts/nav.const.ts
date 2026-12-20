import { IconName } from '../components/icon/icon.data';

export interface NavLink {
	label: string;
	path: string;
	icon: IconName;
	/** URL prefixes that mark this link as current; defaults to `path`. */
	matches?: string[];
}

export const NAV_LINKS: NavLink[] = [
	{ label: 'Theory', path: '/theory', icon: 'study' },
	{ label: 'Practice', path: '/practice', icon: 'check' },
	{ label: 'Climb', path: '/climb', icon: 'library' },
	{
		label: 'Online',
		path: '/online',
		icon: 'globe',
		matches: ['/online', '/class', '/tournament', '/join', '/round', '/world'],
	},
];
