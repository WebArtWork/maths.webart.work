import { Routes } from '@angular/router';
import { buildRouteMeta } from '@wawjs/ngx-default';
import { authGuard, guestGuard } from './feature/auth/auth.guard';
import { companyProfile } from './feature/company/company.data';
import { THEORY_INDEX as THEORIES } from './feature/theory/theory.catalog';
import { loadTheory } from './feature/theory/theory.loader';

const page = (path: string, pageName: string) => ({
	pageName,
	meta: buildRouteMeta(companyProfile, path),
});

const theoryImage = buildRouteMeta(companyProfile, '/theory').image;

export const routes: Routes = [
	{
		// the home page
		path: '',
		pathMatch: 'full',
		data: {
			pageName: 'Maths',
			meta: {
				...buildRouteMeta(companyProfile, '/'),
				title: companyProfile.title,
				titleSuffix: '',
			},
		},
		loadComponent: () =>
			import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
	},
	{ path: 'dashboard', redirectTo: '' },
	{
		path: 'theory',
		children: [
			{
				path: '',
				pathMatch: 'full',
				data: page('/theory', 'Theory'),
				loadComponent: () =>
					import('./pages/theory/theory.component').then((m) => m.TheoryComponent),
			},
			{
				path: 'print/short',
				data: { ...page('/theory/print/short', 'Short theories'), mode: 'short' },
				loadComponent: () =>
					import('./pages/theory-print/theory-print.component').then(
						(m) => m.TheoryPrintComponent,
					),
			},
			{
				path: 'print/full',
				data: { ...page('/theory/print/full', 'Full theories'), mode: 'full' },
				loadComponent: () =>
					import('./pages/theory-print/theory-print.component').then(
						(m) => m.TheoryPrintComponent,
					),
			},
			// one prerendered page per theory
			...THEORIES.map((theory) => ({
				path: theory.slug,
				data: {
					pageName: theory.title.en,
					meta: { ...buildRouteMeta(companyProfile, `/theory/${theory.slug}`), image: theoryImage },
					theory: theory.slug,
				},
				resolve: { content: () => loadTheory(theory.slug) },
				loadComponent: () =>
					import('./pages/theory-lesson/theory-lesson.component').then(
						(m) => m.TheoryLessonComponent,
					),
			})),
		],
	},
	{
		path: 'practice',
		children: [
			{
				path: '',
				pathMatch: 'full',
				data: page('/practice', 'Practice'),
				loadComponent: () =>
					import('./pages/practice/practice.component').then((m) => m.PracticeComponent),
			},
			{
				// a topic id, 'mixed' or 'review'
				path: ':scope',
				data: { pageName: 'Practice', meta: buildRouteMeta(companyProfile, '/practice') },
				loadComponent: () =>
					import('./pages/practice-run/practice-run.component').then(
						(m) => m.PracticeRunComponent,
					),
			},
		],
	},
	{
		path: 'climb',
		data: page('/climb', 'Climb'),
		loadComponent: () => import('./pages/climb/climb.component').then((m) => m.ClimbComponent),
	},
	{
		path: 'online',
		data: page('/online', 'Online'),
		loadComponent: () => import('./pages/online/online.component').then((m) => m.OnlineComponent),
	},
	{
		path: 'world',
		data: page('/world', 'World'),
		loadComponent: () => import('./pages/world/world.component').then((m) => m.WorldComponent),
	},
	{ path: 'world/library', redirectTo: 'world' },
	{
		path: 'class/create',
		canActivate: [authGuard],
		data: { pageName: 'Class', meta: buildRouteMeta(companyProfile, '/online') },
		loadComponent: () => import('./pages/class-form/class-form.component').then((m) => m.ClassFormComponent),
	},
	{
		path: 'class/:id',
		data: { pageName: 'Class', meta: buildRouteMeta(companyProfile, '/online') },
		loadComponent: () => import('./pages/class-detail/class-detail.component').then((m) => m.ClassDetailComponent),
	},
	{
		path: 'tournament/create',
		canActivate: [authGuard],
		data: { pageName: 'Tournament', meta: buildRouteMeta(companyProfile, '/online') },
		loadComponent: () => import('./pages/tournament-form/tournament-form.component').then((m) => m.TournamentFormComponent),
	},
	{
		path: 'join/:id',
		data: { pageName: 'Join', meta: buildRouteMeta(companyProfile, '/online') },
		loadComponent: () => import('./pages/join/join.component').then((m) => m.JoinComponent),
	},
	{
		path: 'round/:id',
		data: { pageName: 'Race', meta: buildRouteMeta(companyProfile, '/online') },
		loadComponent: () => import('./pages/round/round.component').then((m) => m.RoundComponent),
	},
	{
		path: 'privacy',
		data: page('/privacy', 'Privacy'),
		loadComponent: () =>
			import('./pages/privacy/privacy.component').then((m) => m.PrivacyComponent),
	},
	{
		path: 'support',
		data: page('/support', 'Support'),
		loadComponent: () =>
			import('./pages/support/support.component').then((m) => m.SupportComponent),
	},
	{
		path: 'licenses',
		data: page('/licenses', 'Licenses'),
		loadComponent: () =>
			import('./pages/licenses/licenses.component').then((m) => m.LicensesComponent),
	},
	{
		path: 'sign-in',
		data: page('/sign-in', 'Sign in'),
		loadComponent: () =>
			import('./pages/sign-in/sign-in.component').then((m) => m.SignInComponent),
	},
	{
		path: 'profile',
		canActivate: [authGuard],
		data: page('/profile', 'Profile'),
		loadComponent: () =>
			import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
	},
	{
		path: '**',
		redirectTo: '',
	},
];
