<p align="center">
  <img src="assets/img/logo.svg" alt="Dropcode" width="320" />
</p>

<p align="center">
  Drop a link or a note, pick it up with a 4-digit code. 15 minutes, then it is gone.<br />
  No account, no server, no build step.
</p>

<p align="center">
  <a href="https://samandari.dev/dropcode/"><strong>Live demo →</strong></a>
</p>

---

## Why

Moving a long URL between two browser windows usually means emailing it to yourself.
Dropcode replaces that with four digits: paste on one side, type the code on the other.

## How it works

1. **Drop** — paste any text or link, press _Create code_.
2. **Share** — a 4-digit code appears with a 15-minute countdown.
3. **Pick up** — the reader enters the code and gets the message.

The entry is deleted the first time it is read, and expired entries are purged on every
page load, every drop, and every pick-up.

## Features

- 4-digit codes drawn from `crypto.getRandomValues`, never colliding with a live code
- 15-minute TTL with a live countdown and progress bar
- Burn after read — one successful pick-up destroys the entry
- OTP-style code entry: auto-advance, backspace, arrow keys, paste a full code into any cell
- Automatic link detection with an _Open link_ action
- Full English / French interface, remembered between visits
- Light and dark themes via `light-dark()`, following the system preference by default
- Keyboard accessible, `aria-live` status messages, `prefers-reduced-motion` honoured
- Zero dependencies, zero network calls — works from `file://`

## Scope and limits

Dropcode stores entries in `localStorage`. **A code is readable only in the browser and on
the device where it was created** — it is a handoff between tabs and windows, not between
machines. Anything that must cross devices needs a backend; see _Roadmap_.

Because there is no server, there is no rate limiting either: a 4-digit code is 10 000
combinations. The 15-minute TTL and burn-after-read are what keep the exposure window
small. Do not use it for secrets that would matter if guessed.

## Quick start

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# → http://localhost:3000
```

## Deploy to GitHub Pages

1. Push to `main`
2. **Settings → Pages → Build and deployment**
3. Source: **Deploy from branch** → `main` → `/ (root)`
4. Site URL: `https://<username>.github.io/dropcode/`

## Project layout

```
├── index.html              # Markup and i18n bindings
├── favicon.ico             # 16/32/48 multi-size icon
├── site.webmanifest        # PWA metadata
└── assets/
    ├── css/style.css       # Design tokens and components
    ├── js/i18n.js          # EN/FR catalogue and language switch
    ├── js/app.js           # Storage, codes, TTL, UI wiring
    └── img/                # Logo, favicons, OG preview
```

## Configuration

Both constants live at the top of `assets/js/app.js`:

```js
const CONFIG = Object.freeze({
  codeLength: 4,          // digits in a code
  ttlMs: 15 * 60 * 1000,  // lifetime of an entry
  burnAfterRead: true,    // destroy on first successful read
  ...
});
```

Adding a language is one object in `assets/js/i18n.js`; every string in the UI is keyed.

## Roadmap

- Optional backend (Cloudflare Worker + KV) for true cross-device handoff
- QR code for the generated code, pairing with [SAMAKOD](https://github.com/Sama-ndari/samakod)

## Stack

HTML · CSS · vanilla JavaScript · Web Crypto · localStorage

## License

MIT
