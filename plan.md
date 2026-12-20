# Maths plan

Status of the first release and what is next. Update this file when a step finishes or a decision changes.

## Done

- Repository and app shell, based on chess.webart.work with the chess code removed, and on the physics app for the theory pipeline (Markdown to data, short and full versions, print pages).
- 27 bilingual theories in 10 topics (the first is whole-number arithmetic, with problems from 5 + 12 upward) (`content/theories`), written for the НМТ programme. They need a teacher's review before release.
- Practice engine: 54 problem templates covering all 26 theories, an answer checker, rating, rank, streak and a review queue for mistakes. Checked with `npm run check:practice` (21,600 generated problems).
- Online: timed races (tournaments and classes) with a live ranking, invite links, and the 3D World linked to theories and practice.
- Brand: new logo and favicon, `maths.webart.work` everywhere, Ukrainian strings.

## Next

1. **Review the theories and problems with a maths teacher.** Check the Ukrainian terminology and every worked example.
2. **More content.** The НМТ programme is wider than 26 theories (parameters, modulus equations, irrational and logarithmic equations and inequalities, stereometry sections, vectors in space, statistics). Aim for about 100 theories and 150 templates. Each new theory needs at least one template.
3. **Redesign.** The shell still uses the chess colours. Run the Better Design process (design system, spacing review) and make a social cover `src/assets/seo/maths.jpg` (1200 x 630); the pages already point to it.
4. **Rating on the API.** Today the rating is computed in the browser. Phase 0 of the EduDB plan moves it to the API: send one event per answered problem (`app: 'maths'`, `questionId` = the problem id), and write the formula as `server/edudb/ratings/maths.js` (the EduDB standard: start 1000, correct +8 to +20 and a miss -20 to -8 by problem rating, which runs from 1000 for 5 + 12 up to 2000 for the hardest school problems; no Elo, that is chess only).
5. **Sync progress.** Keep rating, mistakes and streak in the shared Firebase project for signed-in learners, then read from there.
6. **Races, classes and the World** (first version built, needs a test with real users). Races use the shared learning Firebase project: `maths_classes/{id}` with `rounds` and `results`. Open items:
   - Deploy the new rules (`npm run rules` in the `learning` repo) and try a race with two accounts. They compile, but they were not run against the emulator (no Java here).
   - Answers are judged in the browser, so a determined player can fake a score (the time is server-side and safe). Fine for a classroom. For prize tournaments, judge on the API (EduDB plan, phase 0).
   - Friends and nicknames (invite a friend by nick), an assignment per class (a topic to finish by a date), rounds history, and a waiting room with a countdown.
   - World: more tables per room, a mini-map, and a mobile joystick if the touch controls need it.
7. **Teacher groups.** Classes are a first version of EduDB teacher groups. When EduDB teachers exist (EduDB plan, phase 2), a class should belong to a teacher profile.
8. **More problem kinds.** Step by step (the learner does each transformation), find all, explore paths and quick drills, as in the platform README.
9. **Native apps.** Not copied from chess (it holds the chess identity and signing). Add Capacitor with `work.webart.maths` when the web app is ready.
10. **Deploy.** DNS for `maths.webart.work`, and the GitHub Pages workflow (`.github/workflows/deploy.yml`) runs `npm run build:seo` on `master`.
