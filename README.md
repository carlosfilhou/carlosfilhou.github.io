<div align="center">

<img src="img/apple-touch-icon.png" width="96" alt="Carlos">

# carlosfilhou.github.io

**The websites for Carlos's iPhone apps: a portfolio, plus one site per app.**

[![Portfolio](https://img.shields.io/badge/Portfolio-live-111?style=for-the-badge)](https://carlosfilhou.github.io)
[![NearBuy](https://img.shields.io/badge/NearBuy-live-f5ecd7?style=for-the-badge&labelColor=3a2a26)](https://carlosfilhou.github.io/nearbuy/)
[![BeepFit](https://img.shields.io/badge/BeepFit-live-30d158?style=for-the-badge&labelColor=111112)](https://carlosfilhou.github.io/beepfit/)

[![GitHub Pages](https://img.shields.io/badge/hosted%20on-GitHub%20Pages-222?logo=github)](https://pages.github.com)
![HTML](https://img.shields.io/badge/HTML%20·%20CSS%20·%20JS-no%20build%20step-555)
![Languages](https://img.shields.io/badge/languages-EN%20·%20PT--BR-2b7a4b)

<img src=".github/readme/phones.jpg" alt="Portfolio, NearBuy home and NearBuy support on iPhone" width="100%">

<sub>On iPhone: the portfolio, the NearBuy home page and NearBuy support.</sub>

</div>

---

## Contents

- [The sites](#the-sites)
- [Folder map](#folder-map)
- [How to change something](#how-to-change-something)
- [Publishing](#publishing)
- [Keeping the apps and the sites in sync](#keeping-the-apps-and-the-sites-in-sync)
- [FAQ](#faq)
- [🇧🇷 Resumo em português](#-resumo-em-português)

---

## The sites

| Site | Address | What's there |
|---|---|---|
| 🧑‍💻 **Portfolio** | [carlosfilhou.github.io](https://carlosfilhou.github.io) | Who Carlos is, the apps, and where to find him |
| 🛒 **NearBuy** | [carlosfilhou.github.io/nearbuy](https://carlosfilhou.github.io/nearbuy/) | Home · [Support](https://carlosfilhou.github.io/nearbuy/support/) · [Privacy](https://carlosfilhou.github.io/nearbuy/privacy/) · [Terms](https://carlosfilhou.github.io/nearbuy/terms/) |
| 🏃 **BeepFit** | [carlosfilhou.github.io/beepfit](https://carlosfilhou.github.io/beepfit/) | Home · [Support](https://carlosfilhou.github.io/beepfit/support/) · [Privacy](https://carlosfilhou.github.io/beepfit/privacy/) · [Terms](https://carlosfilhou.github.io/beepfit/terms/) |

### 🧑‍💻 Portfolio

<img src=".github/readme/portfolio.jpg" alt="Portfolio home page" width="100%">

<details>
<summary><b>📜 See the whole portfolio page</b></summary>
<br>
<p align="center"><img src=".github/readme/portfolio-full.jpg" alt="Full portfolio page" width="70%"></p>

- **Hero:** “I'm Carlos. I build apps for iPhone.” with a black-and-white cutout photo and the app icons floating around it.
- **My apps:** one card per app, with its icon, a short description, platforms and status.
- **Find me:** Instagram, Threads, X, GitHub and e-mail.
- **EN / PT switch** at the top right; English is the default and the choice is remembered.
</details>

### 🛒 NearBuy

<img src=".github/readme/nearbuy.jpg" alt="NearBuy home page" width="100%">

<details>
<summary><b>🛟 Support page</b></summary>
<br>
<img src=".github/readme/nearbuy-support.jpg" alt="NearBuy support page" width="100%">

Contact options plus answers to common questions, in collapsible sections.
</details>

<details>
<summary><b>🔒 Privacy page</b></summary>
<br>
<img src=".github/readme/nearbuy-privacy.jpg" alt="NearBuy privacy policy" width="100%">

What the app stores, what never leaves the iPhone, and how location is used. The App Store listing links here.
</details>

### 🏃 BeepFit

- **Home:** the app working inside a phone, where you choose the times, hold play and follow the workout with the voice and the beeps, plus the five phases and their colors, the features, Premium and common questions.
- **Support, privacy and terms:** same layout as NearBuy.
- It reuses NearBuy's `style.css` and `site.js`, so a change to either one reaches both sites.

---

## Folder map

```text
carlosfilhou.github.io/
├── index.html              ← portfolio (HTML, styles and EN/PT text in one file)
├── img/                    ← portfolio images
│   ├── carlos.png              cutout photo
│   ├── favicon.png             browser-tab icon
│   ├── apple-touch-icon.png    home-screen icon
│   ├── nearbuy.svg             NearBuy icon
│   └── beepfit.svg             BeepFit icon (dark)
├── fonts/                  ← portfolio font, Plus Jakarta Sans, with its license (hosted here, not loaded from Google)
├── nearbuy/                ← NearBuy site
│   ├── index.html              home
│   ├── support/  privacy/  terms/
│   └── assets/
│       ├── js/t-*.js           page text, EN and PT
│       ├── js/home.js          plays the feature loops on the home page
│       ├── css/style.css
│       ├── css/home.css        feature loops on the home page
│       ├── screens/*.webp      app screenshots
│       ├── videos/             feature loops of the app, each with its still image
│       └── img/                icons
├── beepfit/                ← BeepFit site, same layout as nearbuy/
│   ├── index.html              home
│   ├── support/  privacy/  terms/
│   └── assets/
│       ├── js/t-*.js           page text, EN and PT (t-common.js is the footer)
│       ├── js/demo.js          the app working in the home page's phone
│       ├── js/home.js          download bar
│       ├── css/beepfit.css     BeepFit's colors, on top of NearBuy's style.css
│       ├── css/demo.css        the screens shown in that phone
│       ├── audio/*.m4a         the app's voice recordings, played by demo.js
│       └── img/                icons
├── AGENTS.md               ← rules for AI agents working on this repository
├── CLAUDE.md               ← loads AGENTS.md in Claude Code
└── .github/readme/         ← screenshots used in this README
```

---

## How to change something

<details>
<summary><b>✏️ Change a text</b></summary>
<br>

Every text exists twice, in English (`en`) and Portuguese (`pt`). Always change both.

- **Portfolio:** open `index.html` and look for the dictionaries near the end of the file (`T.en` and `T.pt`). For example `beepfitDesc` is the BeepFit card description.
- **NearBuy:** each page has its own text file in `nearbuy/assets/js/`: `t-home.js`, `t-support.js`, `t-privacy.js` and `t-terms.js`.
- **BeepFit:** the same files in `beepfit/assets/js/`, plus `t-common.js` for the text its pages share.
</details>

<details>
<summary><b>🖼️ Change an image or icon</b></summary>
<br>

Replace the file and keep the same name. Icons are SVG files drawn from the apps' own Icon Composer layers, without blur filters, so they stay sharp on iPhone.

Each loop in NearBuy's “Everything in its place” is three files in `nearbuy/assets/videos/`: `name.mp4` (720 px wide, for phones), `name-468.mp4` (468 px, for computers) and `name.webp` (the still image, equal to the loop's first frame). Replace the three together.
</details>

<details>
<summary><b>🌐 How the EN / PT switch works</b></summary>
<br>

Elements carry a `data-i18n="key"` attribute. A small script swaps their content with the text for that key in the chosen language and saves the choice in the browser (`localStorage`). If nothing is saved, the site opens in English.
</details>

<details>
<summary><b>👀 Preview before publishing</b></summary>
<br>

Any static server works, for example:

```bash
python3 -m http.server 4173
```

Then open <http://localhost:4173>.
</details>

---

## Publishing

There is no build step. Every push to `main` goes live on GitHub Pages in about a minute.

```mermaid
flowchart LR
    A[Edit a file] --> B[Commit] --> C[Push to main] --> D[GitHub Pages] --> E[Live in ~1 min]
```

If a change doesn't show up, the browser is showing a cached copy: press **Cmd + Shift + R** (Chrome) or **Cmd + Option + R** (Safari).

---

## Keeping the apps and the sites in sync

The NearBuy and BeepFit app projects each have a **Website sync** rule in their `AGENTS.md`. Whenever a change to an app makes something on these sites outdated (a feature, a limit, privacy details, the icon, a screenshot, the release status), the agent working on the app updates the matching pages here too, in English and Portuguese, and publishes them together with the app's commit.

```mermaid
flowchart LR
    A[Change in the app] --> B{Is it on a site?}
    B -- yes --> C[Update the app's site]
    B -- yes --> D[Update the portfolio card]
    C --> E[Publish with the app commit]
    D --> E
    B -- no --> F[Nothing to do]
```

---

## FAQ

<details>
<summary><b>Why is this repository public?</b></summary>
<br>

GitHub Pages is free only for public repositories. Everything here is already published on the web, and the repository holds no passwords or keys.
</details>

<details>
<summary><b>Will the apps get their own domain?</b></summary>
<br>

That's the plan. When a domain is bought, it can point to the app's folder here, and the GitHub address keeps working.
</details>

<details>
<summary><b>Where are privacy policies and support pages?</b></summary>
<br>

On each app's own site (for example `nearbuy/privacy/` and `nearbuy/support/`), not on the portfolio.
</details>

---

## 🇧🇷 Resumo em português

<details>
<summary><b>Abrir o resumo</b></summary>
<br>

Este repositório guarda os sites dos apps do Carlos, publicados de graça pelo GitHub Pages:

- **Portfólio:** [carlosfilhou.github.io](https://carlosfilhou.github.io). Quem é o Carlos, os apps e as redes sociais.
- **NearBuy:** [carlosfilhou.github.io/nearbuy](https://carlosfilhou.github.io/nearbuy/). Início, Suporte, Privacidade e Termos.
- **BeepFit:** [carlosfilhou.github.io/beepfit](https://carlosfilhou.github.io/beepfit/). Início, Suporte, Privacidade e Termos.

Todo texto existe em inglês e em português; mude sempre os dois. Cada envio (push) para a branch `main` entra no ar em cerca de um minuto. Os projetos do NearBuy e do BeepFit têm uma regra que manda atualizar estes sites sempre que algo no app mudar.
</details>

---

<div align="center">
<sub>Made by <a href="https://github.com/carlosfilhou">@carlosfilhou</a> · Instagram · Threads · X: <b>@carlosfilhou</b></sub>
</div>
