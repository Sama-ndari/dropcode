<p align="center">
  <img src="assets/img/logo.svg" alt="Dropcode" width="320" />
</p>

<p align="center">
  Hand a link from one browser to another with a 4-digit code.<br />
  Peer-to-peer. No account, no server, nothing stored anywhere.
</p>

<p align="center">
  <a href="https://www.samandari.dev/dropcode/"><strong>Live demo →</strong></a>
</p>

---

## Why

Moving a long URL between two machines usually means emailing it to yourself.
Dropcode replaces that with four digits typed into a page.

## How it works

The code is not a key to a locker — it is a **rendezvous number**.

1. **Drop** — device A pastes a link and gets a code, say `7392`.
2. **Meet** — device B types `7392`. Both browsers join a room named after the
   code and find each other through public [Nostr](https://nostr.com) relays.
3. **Hand over** — the payload travels **straight from A to B** over encrypted
   WebRTC, then both leave the room.

Nothing is written to a server at any point. The payload exists in device A's
tab, in flight, and then in device B's tab. The rendezvous is itself encrypted
with the code, so relay operators see neither the room nor who is in it.

## What that costs you

- **Both tabs must be open at the same time.** This is a live handover, not a
  drop box. Close the sending tab and the code dies with it.
- **Some networks block direct connections.** Strict NAT and corporate
  firewalls need a TURN relay, which Dropcode does not run. Those handovers
  fail with a clear message rather than silently hanging.
- **A code is only as private as you keep it.** While device A waits, anyone
  typing those four digits gets the payload. The window is short and
  `maxUsers: 2` keeps a third party out once a handover starts, but do not use
  Dropcode for something that would matter if guessed.

## Features

- 4-digit codes from `crypto.getRandomValues`, retried if another sender holds one
- End-to-end encrypted WebRTC transfer, with the rendezvous encrypted by the code
- Live session states: waiting, delivered, expired, failed — each one announced
- 15-minute waiting window with a countdown and progress bar
- OTP-style entry: auto-advance, backspace, arrow keys, paste a full code anywhere
- Automatic link detection with an _Open link_ action
- Full English / French interface, remembered between visits
- Light and dark themes via `light-dark()`, swapped with a View Transition
- Keyboard accessible, `aria-live` status, `prefers-reduced-motion` honoured
- One vendored dependency, no CDN at runtime, no build step

## Quick start

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# → http://localhost:3000
```

Open it in two browsers — two machines, or one plus a private window — and hand
a link across.

## Deploy to GitHub Pages

1. Push to `main`
2. **Settings → Pages → Build and deployment**
3. Source: **Deploy from branch** → `main` → `/ (root)`
4. Site URL: `https://<username>.github.io/dropcode/`

## Project layout

```
├── index.html                   # Markup and i18n bindings
├── favicon.ico                  # 16/32/48 multi-size icon
├── site.webmanifest             # PWA metadata
└── assets/
    ├── css/style.css            # Entry point, imports the modules below
    │   └── modules/             # 01-base · 02-shell · 03-forms
    │                            # 04-handoff · 05-feedback
    ├── js/config.js             # App id, code length, timeouts
    ├── js/i18n.js               # EN/FR catalogue and language switch
    ├── js/transport.js          # Rendezvous, handover, session lifecycle
    ├── js/app.js                # UI wiring
    ├── js/vendor/trystero.min.js  # Serverless WebRTC matchmaking (MIT)
    └── img/                     # Logo, favicons, OG preview
```

## Configuration

Everything tunable lives in `assets/js/config.js`:

```js
window.DropcodeConfig = Object.freeze({
  appId: "dropcode.samandari.dev", // namespaces the rendezvous
  codeLength: 4, // digits in a code
  waitMs: 15 * 60 * 1000, // how long a sender waits
  claimTimeoutMs: 25000, // how long a receiver tries
  maxCodeAttempts: 5, // retries when a code is taken
});
```

Adding a language is one object in `assets/js/i18n.js`; every string is keyed.

## Credits

Peer discovery by [Trystero](https://github.com/dmotz/trystero) (MIT), vendored
in `assets/js/vendor/`.

## Stack

HTML · CSS · vanilla JavaScript · WebRTC · Web Crypto

## License

MIT
