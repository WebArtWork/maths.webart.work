import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
	{ path: 'profile', renderMode: RenderMode.Client },
	{ path: 'practice/**', renderMode: RenderMode.Client },
	{ path: 'climb', renderMode: RenderMode.Client },
	{ path: 'world', renderMode: RenderMode.Client },
	{ path: 'class/**', renderMode: RenderMode.Client },
	{ path: 'tournament/**', renderMode: RenderMode.Client },
	{ path: 'join/**', renderMode: RenderMode.Client },
	{ path: 'round/**', renderMode: RenderMode.Client },
	{ path: '**', renderMode: RenderMode.Prerender },
];
