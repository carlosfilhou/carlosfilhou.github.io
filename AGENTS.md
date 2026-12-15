# carlosfilhou.github.io Development Rules

These instructions apply to the entire repository: the portfolio site and the app sites inside it.

The assistant is authorized to inspect all project folders and files.

## Scope and changes

- Make only the changes explicitly requested by the user.
- Keep every change minimal and focused. Avoid unrelated cleanup and broad refactors.
- Do not change the site's appearance, structure, or behavior unless explicitly requested.
- When fixing an issue, change only what is necessary to resolve it.
- Preserve existing user changes and do not overwrite unrelated work.
- A request about one site (portfolio, NearBuy, BeepFit) changes only that site, unless the same information also appears on another one.

## Web development

- The site is plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages. Do not introduce frameworks, package managers, build tools, or third-party libraries or services.
- The portfolio is the root `index.html` (HTML, styles, script and text in one file) plus `img/` and `fonts/`. The NearBuy site is the `nearbuy/` folder. The BeepFit site is the `beepfit/` folder, with the same layout. Its pages load NearBuy's `style.css` and `site.js`, and then `beepfit/assets/css/beepfit.css`.
- Reuse the existing code, such as `nearbuy/assets/js/site.js` and `nearbuy/assets/css/style.css`, instead of duplicating it.
- Security: every page starts its `<head>` with the `Content-Security-Policy` and `referrer` meta tags, like the existing pages, and loads nothing (scripts, styles, fonts, images, audio, video) from other sites. A new page copies the CSP of a page of the same site. When a page starts using a new kind of file of its own (for example audio or video), add only the matching `'self'` directive to that page's CSP (`media-src 'self'`). The portfolio's CSP allows its inline `<style>` and `<script>`; keep the other pages free of inline styles and scripts.
- Files loaded with a version in the address (`style.css?v=202611301400`) are cached by browsers. When changing one of them, update its `?v=` to the current date and time (`YYYYMMDDHHMM`) on every page that loads it.
- Every change must work in both the computer and the phone version of the site, in the same task. Both come from the same page, and the `@media` blocks adjust it by width (NearBuy: 920px and 680px in `style.css`; BeepFit: the same widths in `beepfit.css`; portfolio: 640px in `index.html`). Check the sizes and positions of what changed at each width, and adjust the `@media` blocks when needed.
- Images and icons must be sharp everywhere, on computers and phones:
  - No `<filter>` (shadow or blur) in SVG files: Safari draws them in low resolution and the icon looks blurry. If an icon needs a shadow, use CSS `box-shadow` on the element.
  - PNG, JPG and WebP files need at least 3 times the width they are displayed at on phones and 2 times on computers (an image shown 240px wide on a phone needs 720px).
  - Never enlarge a small image to reach that size. If there is no larger original, ask the user for it.
- Keep existing page addresses working. The App Store listings and the apps link to them, so ask before renaming, moving, or removing a page.
- Do not add placeholder content. Ask for missing text, images, or links when necessary.
- The repository is public and everything in it is published. Never add passwords, keys, private data, or full paths from the user's computer to any file, including this one.

## Content and accessibility

- The site supports English (`en`, the default) and Brazilian Portuguese (`pt`). Every text added or changed goes into both languages in the same change. Do not add other languages until the user requests them.
- Where the text lives:
  - Portfolio: the `T.en` and `T.pt` dictionaries near the end of `index.html`, and the matching English text in the HTML.
  - NearBuy home and support: `nearbuy/assets/js/t-home.js` and `t-support.js`, and the matching English text in the HTML.
  - NearBuy privacy and terms: the `data-lang-block="en"` and `data-lang-block="pt"` blocks in each page's HTML. Their titles and descriptions are in `t-privacy.js` and `t-terms.js`.
  - Text shared by the NearBuy pages (menu and footer): `COMMON` in `nearbuy/assets/js/site.js`.
  - BeepFit: the same file names in `beepfit/assets/js/`, and the same blocks in its privacy and terms pages. `t-common.js` replaces the `COMMON` texts that are different for BeepFit.
- When a change affects what a page is about, also check its `<title>`, `<meta name="description">` and `og:` tags.
- Do not add marketing copy or claims the user did not ask for.
- Preserve alternative text, `aria-` attributes, and keyboard access. Keep accessibility consistent whenever modifying interactive elements.

## App information

- The site and the apps must always say the same thing. The app projects are in `../../Apps/NearBuy` and `../../Apps/BeepFit`, and their `AGENTS.md` files have a Website sync section that lists what each site shows.
- Before adding or changing a statement about an app (features, limits, devices, languages, permissions, privacy, price, release status), confirm it in that app's project. If the app and the request disagree, ask the user.
- When information about an app changes, search the whole site for the old wording (`grep -ri`) so no page is missed, including the portfolio.
- Do not change the app projects from here unless the user explicitly asks.

## Validation

- After changing files, run these checks without asking:
  - JavaScript files have no syntax errors (`node` is not installed; use macOS's own `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -e "checkSyntax('file.js')"`, which exits with an error when the file is invalid).
  - Every text key used by the changed pages exists in both `en` and `pt`.
  - Local links, images, styles, and scripts used by the changed pages point to files that exist.
  - Images and icons added or changed follow the sharpness rules in Web development (compare the file's pixels with its displayed size, and search the SVG files for `<filter`).
- The user always tests manually. Never start any other test on your own initiative, not even to investigate a bug: no browser screenshots, clicks, form submissions, or automated browser tests, and do not delegate them. Ask for permission first and wait for a yes. Permission covers only the test that was approved.
- After each task that changes a page, open it for the user without asking: serve the repository locally (`python3 -m http.server 4173 --bind 127.0.0.1`, reusing the server if it is already running) and open the changed page in the built-in browser of the Claude app. Opening the page is not testing.
- Keep final answers short and lead with what changed. Do not include a manual test guide or a delivery checklist. Mention in one line that visual and interaction checks were left to the user, and call out only a step that failed or could not be done. Give manual test steps only when the user asks for them.
- Before the final answer of every task that changes the site, check that each step below was done, and do any that is missing before replying:
  1. The checks above passed.
  2. Both languages are updated.
  3. The `?v=` of every changed versioned file is updated on every page that loads it.
  4. The change covers both the computer and the phone version.
  5. `README.md` is updated if the change needs it.
  6. The changed page is open in the built-in browser.
  7. `AGENTS.md` was re-read in full.

## Publishing

- The site is one GitHub Pages repository (`github.com/carlosfilhou/carlosfilhou.github.io`, branch `main`). Every push to `main` goes live in about a minute, so pushing is publishing.
- Before editing, run `git pull --ff-only`, because the app projects also publish changes here. If it fails, tell the user instead of forcing it.
- Do not commit or push until the user asks.
- After a push, check that the live page loads with the new content, and report it.

## Communication

- Whenever the user says they are going to commit, suggest a concise commit title based on the changes made together. Do not create the commit unless explicitly requested.
- When the user asks for a commit, commit everything: stage every pending change in the repository (`git add -A`), including changes made before the conversation or by other sessions, so the remote repository has exactly what is in this folder. Review the whole diff first and give the commit a concise title that makes sense for all of it, with the details in the body. Commit to the current branch and push it to `origin` in the same step, without asking. Leave a file out only when the user says so or when it holds a secret (a password, key or token), and then say which one. The `beepfit-pending` and `nearbuy-pending` branches are not part of this: a commit request never merges or pushes them, because their changes go live only with each app's update (see the Publishing rules in that app's `AGENTS.md`). Never force-push or rewrite published history.
- Every commit request also includes a project backup, done without asking for permission, after the commit and push:
  - Copy the whole repository folder (including `.git`, excluding `.claude`) into `../../Apps/Project Backup`.
  - Name the copy `carlosfilhou.github.io - backup DD:MM:YY HH.MM` with the current local date and 24-hour time (for example `carlosfilhou.github.io - backup 04:10:26 21.50`). Finder shows the colons as slashes (`04/10/26`).
  - After confirming the new copy is complete, delete the oldest backup of this site only if there are more than 5. Determine the oldest by the date and time in the folder name (day, month, year, hour, minute), not by file system dates. Delete only one folder.
  - Never touch backups of other projects (folders not starting with `carlosfilhou.github.io - backup`).
  - Delete the oldest backup yourself. If a permission prompt or auto-mode block stops the deletion, ask the user to approve it and run it again; do not hand the command over for the user to run.
- Keep `README.md` current without being asked: whenever a change adds something worth documenting (a page, site, file, or behavior) or makes existing README information outdated or wrong, update the README in the same change, including its Portuguese summary when affected. Edit only the affected parts and follow its existing structure and tone.
- When modifying an existing file, provide the complete final file without ellipses. For newly created code, a snippet is acceptable.
- For simple requests or when the user asks to “just do it,” implement the smallest suitable change and respond concisely.
- Ask the user before making any important product, content, behavior, or architecture decision that is not explicitly defined by the request.
- Clearly report what changed and whether the checks passed.
