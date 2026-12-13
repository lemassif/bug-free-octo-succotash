# CLAUDE.md

Rules for Claude in this repo. The repo is a family arcade plus learning
apps, published with GitHub Pages from `main`. The most important app is
**Chance Academy** (`chance/`), built for Rick's grandson Chance, age 7.
`README.md` lists every app; `CHANCE.md` documents Chance Academy in full.

## Chance's commands

Chance can change his own app. In Chance Academy he taps **💡 My Idea**,
says or types what he wants, and taps **Send to Papa**. Papa (Rick) pastes
the result into Claude. Each command is one line:

```
Chance says: make the black hole purple (in Star Show)
```

Treat any line starting with `Chance says:` (or Rick saying "Chance wants…")
as a change request for Chance Academy, covering the whole app, not just the
screen it came from. Do it without asking unless the request is unclear or
breaks a rule below; then ask Rick one short question.

### How to carry one out

1. **Find where it lives.** Content is kept apart from code on purpose:
   | Request is about | Edit |
   |---|---|
   | Star Show: words, colors, stars to tap | `chance/data/starshow.js` |
   | Star Show: what happens on screen, timing, camera | `chance/js/starshow.js` |
   | Story Time stories and questions | `chance/data/stories.js` |
   | The 60 days of lessons | `chance/data/unit1-space.js`, `unit2-woods.js`, `unit3-forces.js` |
   | My Body books | `chance/js/body.js`, `chance/data/body-photos.js` |
   | Spelling Rocket | `chance/js/rocket.js` |
   | Home screen tiles and screens | `chance/index.html`, `chance/js/app.js`, `chance/app.css` |
   A request for something new (a new planet show, a new game) gets a new
   tile, screen and module, following the Star Show as the pattern.
2. **Make the change** the way a good children's museum would: kid-safe,
   true, and readable by a second-grader.
3. **Bump the version** (minor for something new, patch for a tweak) in all
   of these, or the iPad keeps the old copy:
   `chance/js/updater.js` (VERSION and BUILT), `chance/version.json`
   (version, built, and a one-line note naming Chance's idea),
   `chance/sw.js` (CACHE), and every `?v=` in `chance/index.html`.
   A new file also goes in `sw.js` ASSETS and `build-single-file.js` SCRIPTS.
4. **Test.** Start `npx http-server -p 8099 -s .` from the repo root, then run
   `node chance/test/regress.js`, `node chance/test/starshow.js`, and the test
   for the part you changed. All must pass.
5. **Rebuild** `node chance/build-single-file.js` and
   `node chance/build-single-file.js --page-content`.
6. **Document** the change in `CHANCE.md`.
7. **Commit and push to `main`** with a message that starts
   `Chance's idea:`. Pages publishes it, and the iPad picks it up from
   Grown-Ups → ⬆️ Update the app (or by itself on the home screen).
8. **Reply to Rick in two parts:** one sentence for Rick on what changed and
   the version, then one short line he can read aloud to Chance, such as
   "Done, Chance! The black hole is purple now."

### Rules that override a command

- Never delete or reset his progress, stars, badges, recordings or homework
  (localStorage and IndexedDB keys).
- Never remove a screen or feature because of a command; change or add instead.
  Removing something needs Rick's yes.
- Facts stay true. If he asks for something false ("make the Sun blue"),
  do it as clearly labeled pretend or explain it in the reply, and ask Rick.
- Nothing scary, violent, or unsuitable for a 7-year-old. Nothing that
  collects data, signs in, or talks to anyone outside the app.
- No em dashes in anything he reads or hears.
- If a command would take more than one session's work, do the first useful
  piece, ship it, and tell Rick what is left.
