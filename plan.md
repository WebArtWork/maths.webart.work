# Maths plan

Status of the first release and what is next. Update this file when a step finishes or a decision changes.

## Done

- Repository and app shell, based on chess.webart.work with the chess code removed, and on the physics app for the theory pipeline (Markdown to data, short and full versions, print pages).
- 26 bilingual theories in 9 topics (`content/theories`), written for the НМТ programme. They need a teacher's review before release.
- Practice engine: 54 problem templates covering all 26 theories, an answer checker, rating, rank, streak and a review queue for mistakes. Checked with `npm run check:practice` (21,600 generated problems).
- Brand: new logo and favicon, `maths.webart.work` everywhere, Ukrainian strings.

## Next

1. **Review the theories and problems with a maths teacher.** Check the Ukrainian terminology and every worked example.
2. **More content.** The НМТ programme is wider than 26 theories (parameters, modulus equations, irrational and logarithmic equations and inequalities, stereometry sections, vectors in space, statistics). Aim for about 100 theories and 150 templates. Each new theory needs at least one template.
3. **Redesign.** The shell still uses the chess colours. Run the Better Design process (design system, spacing review) and make a social cover `src/assets/seo/maths.jpg` (1200 x 630); the pages already point to it.
4. **Rating on the API.** Today the rating is computed in the browser. Phase 0 of the EduDB plan moves it to the API: send one event per answered problem (`app: 'maths'`, `questionId` = the problem id), and write the formula as `server/edudb/ratings/maths.js` (start 1000, K 48 for the first 20 answers then 24, problem rating 700 + 200 x level).
5. **Sync progress.** Keep rating, mistakes and streak in the shared Firebase project for signed-in learners, then read from there.
6. **The 3D world.** Chess has a walkable temple with a room for every theory (`chess.webart.work`: `src/app/pages/world`, `src/app/feature/world`, about 2,700 lines of three.js). Rework it for Maths: a room per topic, and tables that show a maths problem instead of a chess board. Not started.
7. **Classes.** Chess has teacher classes with weekly lessons and tournaments. Rebuild them for Maths (assign a topic, follow results) once EduDB teacher groups exist (EduDB plan, phase 2).
8. **More problem kinds.** Step by step (the learner does each transformation), find all, explore paths and quick drills, as in the platform README.
9. **Native apps.** Not copied from chess (it holds the chess identity and signing). Add Capacitor with `work.webart.maths` when the web app is ready.
10. **Deploy.** DNS for `maths.webart.work`, and the GitHub Pages workflow (`.github/workflows/deploy.yml`) runs `npm run build:seo` on `master`.
