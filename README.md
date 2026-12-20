# Maths

Maths learning at https://maths.webart.work: theories in English and Ukrainian, and practice with fresh problems every time. Built with Angular 22 and prerendered pages. It is the maths app of [EduDB](https://github.com/WebArtWork/edudb.webart.work) and follows the same structure as the other learning apps.

## What is in it

- **Theories** (`content/theories/NNN.md`): each has a short version and a detailed one (core idea, rules and formulas, how to solve, worked example, common mistakes, try it, related theories), in both languages. Nine topics follow the school programme and the НМТ. Topic boundaries are in `content/theory-groups.json`.
- **Practice**: problems are generated from templates (`src/app/feature/practice/practice.templates.ts`), so every attempt has new numbers. Answers are checked for equivalent forms (`3/4` and `0.75`), several roots in any order, single choice and multiple choice. Every problem has a worked solution in both languages and links to its theory.
- **Rating, rank, streak and mistakes**: an Elo-style rating per learner, six ranks from Counter to Mathematician, a day streak, and missed problems that come back after 1, 3 and 7 days. Kept in the browser for now (`maths_progress`), see `plan.md`.
- Short and full print pages, study marks, Google and Apple sign-in, English and Ukrainian interface.

## Working on it

`npm ci` then `npm start`. Production output: `dist/app/browser` from `npm run build:seo`.

| Command | What it does |
|---|---|
| `npm run theories:import` | Turns `content/theories/*.md` into `src/data/theory`, the lazy loaders and the page SEO. Run after editing a theory. |
| `npm run check:content` | Checks the imported theories (both languages, related links, topic coverage). With `-- --built` it also checks the prerendered pages. |
| `npm run check:practice` | Generates thousands of problems from every template and checks text, solutions, answers and the checker. Run after editing a template. |
| `npm run build:seo` | Import, production build, sitemap and the content checks on the built pages. |

### Adding a theory

Copy `content/theories/001.md`, keep its structure exactly (four sections, seven detailed parts), number it next, add it to a topic in `content/theory-groups.json` and run `npm run theories:import`. No em dashes. Formulas are plain Unicode text.

### Adding a problem template

Add a `t('id', theoryNumber, 'topic-id', level, kind, make)` entry to `practice.templates.ts`. `make` builds the text and the worked solution in both languages from a seeded generator, and computes the answer from the same numbers. Then run `npm run check:practice`.

Source: https://github.com/WebArtWork/maths.webart.work. The web app uses the shared learning Firebase project (`learning-c2766`).
